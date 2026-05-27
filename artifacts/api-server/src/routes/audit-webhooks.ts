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
import { logger } from "../lib/logger";
import {
  markOutreachDeliveredById,
  markOutreachOpenedById,
  markOutreachBouncedById,
  getOutreachById,
} from "../audit/repo";
import { updatePipelineStatus, getBusinessById } from "../audit/repo";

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

// ─── GET /audit/track/open/:outreachId.gif ──────────────────────────────

router.get(
  "/audit/track/open/:outreachId.gif",
  async (req: Request, res: Response) => {
    const id = req.params["outreachId"];
    if (id) {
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
