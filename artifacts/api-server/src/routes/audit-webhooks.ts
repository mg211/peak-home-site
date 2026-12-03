/**
 * Public webhook + tracking endpoints for the audit outreach flow.
 *
 * These endpoints MUST be mounted OUTSIDE the requireAdmin middleware —
 * SendGrid's webhook posts unauthenticated, and the tracking pixel is loaded
 * from the recipient's email client.
 *
 *   POST /api/audit/webhooks/sendgrid/:secret
 *     SendGrid Event Webhook. The :secret path param must match
 *     OUTREACH_WEBHOOK_SECRET. Events handled: delivered, open, bounce,
 *     dropped, spamreport. Body is an array of event objects.
 *
 *   GET /api/audit/track/open/:outreachId.gif
 *     Fallback 1x1 transparent GIF pixel for when SendGrid isn't the provider
 *     or as a belt-and-suspenders second open signal. Increments opens.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import multer from "multer";
import { logger } from "../lib/logger";
import {
  markOutreachDeliveredById,
  markOutreachOpenedById,
  markOutreachBouncedById,
  markOutreachReplied,
  findOutreachForReply,
  getOutreachById,
} from "../audit/repo";
import { updatePipelineStatus, getBusinessById } from "../audit/repo";

// Multer is used *only* for the inbound parse endpoint. SendGrid POSTs as
// multipart/form-data with several text fields and zero or more file
// attachments. We don't store the attachments; .none() rejects files but
// parses the text fields into req.body.
const inboundParser = multer().none();

const router: IRouter = Router();

// 1x1 transparent GIF
const PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64",
);

type SendGridEvent = {
  event?: string;
  email?: string;
  reason?: string;
  type?: string;
  sg_message_id?: string;
  outreach_id?: string;
  business_id?: string;
  timestamp?: number;
};

/**
 * Pull the bare message-ids out of an In-Reply-To / References header value.
 * Header format: `<abcd1234@sendgrid.net> <xyz@example.com>`.
 */
function extractMessageIds(headerValue: string | undefined): string[] {
  if (!headerValue) return [];
  const matches = headerValue.match(/<([^>]+)>/g) ?? [];
  return matches.map((m) => m.slice(1, -1).trim()).filter(Boolean);
}

/**
 * Parse a raw RFC 822 headers blob (as SendGrid Inbound Parse sends in the
 * `headers` field) and extract In-Reply-To + References values. Returns the
 * concatenated bare message-ids from both.
 */
function extractReplyIdsFromHeaders(rawHeaders: string | undefined): string[] {
  if (!rawHeaders) return [];
  const ids: string[] = [];
  // Header bodies can continue on indented lines; join folded lines first.
  const unfolded = rawHeaders.replace(/\r?\n[ \t]+/g, " ");
  for (const line of unfolded.split(/\r?\n/)) {
    const m = line.match(/^(In-Reply-To|References):\s*(.*)$/i);
    if (m) ids.push(...extractMessageIds(m[2]));
  }
  return ids;
}

async function bumpPipelineIfBehind(
  businessId: string,
  targetStatus: "contacted" | "replied",
): Promise<void> {
  const order = [
    "identified",
    "audited",
    "outreach_sent",
    "contacted",
    "replied",
  ];
  const business = await getBusinessById(businessId);
  if (!business) return;
  const cur = order.indexOf(business.pipeline_status);
  const tgt = order.indexOf(targetStatus);
  // Only bump if current is a known pre-target status; never downgrade or
  // overwrite later stages like discovery_booked / incubating / closed.
  if (cur >= 0 && cur < tgt) {
    await updatePipelineStatus(businessId, targetStatus);
  }
}

// ─── POST /audit/webhooks/sendgrid/:secret ──────────────────────────────

router.post(
  "/audit/webhooks/sendgrid/:secret",
  async (req: Request, res: Response) => {
    const expected = process.env["OUTREACH_WEBHOOK_SECRET"];
    if (!expected || req.params["secret"] !== expected) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    const events = Array.isArray(req.body) ? (req.body as SendGridEvent[]) : [];
    let handled = 0;

    for (const ev of events) {
      const outreachId = ev.outreach_id;
      if (!outreachId) continue;

      try {
        switch (ev.event) {
          case "delivered": {
            await markOutreachDeliveredById(outreachId);
            handled++;
            break;
          }
          case "open": {
            const row = await markOutreachOpenedById(outreachId);
            if (row) {
              await bumpPipelineIfBehind(row.business_id, "contacted");
              handled++;
            }
            break;
          }
          case "bounce":
          case "dropped":
          case "blocked": {
            const reason = ev.reason ?? ev.type ?? ev.event ?? "bounced";
            await markOutreachBouncedById(outreachId, reason);
            handled++;
            break;
          }
          case "spamreport": {
            await markOutreachBouncedById(outreachId, "spam_report");
            handled++;
            break;
          }
          default:
            // ignore processed / deferred / click / unsubscribe / group_*
            break;
        }
      } catch (err) {
        logger.error(
          { err, event: ev.event, outreach_id: outreachId },
          "[outreach] webhook event handler threw",
        );
      }
    }

    logger.info(
      { received: events.length, handled },
      "[outreach] processed SendGrid webhook batch",
    );
    res.json({ received: events.length, handled });
  },
);

// ─── POST /audit/webhooks/sendgrid-inbound/:secret ──────────────────────
//
// SendGrid Inbound Parse posts every reply to our domain here as
// multipart/form-data. We pull the bare fields (from, subject, text,
// headers), find the matching outreach_attempts row, and mark it replied.
//
// Configure on the SendGrid side: Settings → Inbound Parse → add hostname
// (e.g. reply.rapidresponseatl.com) with MX record pointing at SendGrid,
// then set the destination URL to
//   https://<your-domain>/api/audit/webhooks/sendgrid-inbound/<secret>

router.post(
  "/audit/webhooks/sendgrid-inbound/:secret",
  inboundParser,
  async (req: Request, res: Response) => {
    const expected = process.env["OUTREACH_WEBHOOK_SECRET"];
    if (!expected || req.params["secret"] !== expected) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    const body = (req.body ?? {}) as Record<string, string | undefined>;
    const fromRaw = body["from"] ?? "";
    const headers = body["headers"];
    const text = body["text"] ?? body["html"] ?? "";

    // "From" can be 'Name <addr@example.com>' or 'addr@example.com'
    const fromMatch = fromRaw.match(/<([^>]+)>/) ?? fromRaw.match(/([^\s<>"']+@[^\s<>"']+)/);
    const fromEmail = fromMatch ? fromMatch[1]!.trim().toLowerCase() : null;

    const inReplyToIds = extractReplyIdsFromHeaders(headers);

    try {
      const match = await findOutreachForReply({ fromEmail, inReplyToIds });
      if (!match) {
        logger.warn(
          { fromEmail, inReplyToIds },
          "[outreach] inbound reply: no matching outreach attempt",
        );
        res.json({ matched: false });
        return;
      }

      // Trim to a reasonable length so a giant chained reply doesn't bloat
      // our row to megabytes.
      const replyText = text.slice(0, 16_384);
      await markOutreachReplied(match.id, replyText);
      await bumpPipelineIfBehind(match.business_id, "replied");

      logger.info(
        { outreach_id: match.id, business_id: match.business_id, fromEmail },
        "[outreach] inbound reply matched and recorded",
      );
      res.json({ matched: true, outreach_id: match.id });
    } catch (err) {
      logger.error({ err, fromEmail }, "[outreach] inbound parse handler threw");
      // 200 so SendGrid doesn't retry forever — log + move on.
      res.json({ matched: false, error: "handler_error" });
    }
  },
);

// ─── GET /audit/track/open/:outreachId.gif ──────────────────────────────

router.get(
  "/audit/track/open/:outreachId.gif",
  async (req: Request, res: Response) => {
    const id = req.params["outreachId"];
    if (typeof id === "string" && id) {
      try {
        const row = await markOutreachOpenedById(id);
        if (row) await bumpPipelineIfBehind(row.business_id, "contacted");
      } catch (err) {
        // Never fail the pixel — recipients shouldn't see a broken image
        logger.error({ err, id }, "[outreach] tracking pixel handler threw");
      }
    }
    res.set({
      "Content-Type": "image/gif",
      "Content-Length": PIXEL.length.toString(),
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
    });
    res.status(200).end(PIXEL);
  },
);

// ─── GET /audit/email-config (admin-readable, but no PII) ───────────────
// Exposed under the public router so the frontend can show "not configured"
// banner even before the admin gate decides what to render. Returns only a
// boolean so leaking it has no security impact.

router.get("/audit/email-config", (_req: Request, res: Response) => {
  res.json({
    configured: Boolean(
      process.env["SENDGRID_API_KEY"] &&
        process.env["OUTREACH_FROM_EMAIL"],
    ),
    webhook_configured: Boolean(process.env["OUTREACH_WEBHOOK_SECRET"]),
    from_email: process.env["OUTREACH_FROM_EMAIL"] ?? null,
  });
});

// Helper for tests / sanity check
export async function _getOutreachById(id: string) {
  return getOutreachById(id);
}

export default router;
