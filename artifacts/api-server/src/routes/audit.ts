/**
 * Audit & Lead Incubation API
 * ============================
 *
 *   POST /api/audit/discover          → Run discovery for {city, vertical}
 *   GET  /api/audit/businesses        → List businesses + latest audits + filters
 *   GET  /api/audit/businesses/:id    → Single business detail with audit + signals
 *   POST /api/audit/businesses/:id/refresh → Re-enqueue all signal jobs
 *   PATCH /api/audit/businesses/:id   → Update pipeline_status / notes
 *   POST /api/audit/outreach/draft    → Render an outreach template
 *   POST /api/audit/outreach          → Log an outreach attempt
 *   GET  /api/audit/templates         → List the 3 template definitions
 *
 * All endpoints require admin auth via requireAdmin.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { requireAdmin } from "../middleware/require-admin";
import { logger } from "../lib/logger";
import { searchNearby } from "../audit/crawlers/google-places";
import {
  enqueueJobs,
  getBusinessById,
  getJobCountsByBusiness,
  getJobStatusForBusiness,
  getLatestAudit,
  listBusinesses,
  listContacts,
  listOutreach,
  recordOutreach,
  updatePipelineStatus,
  upsertBusinessFromPlace,
  markOutreachReplied,
  markOutreachBouncedById,
} from "../audit/repo";
import {
  sendOutreachEmail,
  isEmailConfigured,
  getFromAddress,
} from "../audit/email-sender";
import { enqueueFullAudit } from "../audit/worker";
import { syncBusinessToNotion } from "../audit/notion-sync";
import {
  TEMPLATES,
  renderTemplate,
  type TemplateKey,
} from "../audit/templates";
import {
  VERTICALS,
  MSAS,
  MSA_SEED_CITIES,
  inferMsa,
  type Vertical,
  type Msa,
} from "../audit/types";
import { db, rawSignalsTable, outreachAttemptsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";

const router: IRouter = Router();

router.use("/audit", requireAdmin);

// ─── POST /audit/discover ───────────────────────────────────────────────

router.post("/audit/discover", async (req: Request, res: Response) => {
  const { city, vertical, limit } = req.body as {
    city?: string;
    vertical?: string;
    limit?: number;
  };

  if (!city || typeof city !== "string") {
    res.status(400).json({ error: "city is required" });
    return;
  }
  if (!vertical || !VERTICALS.includes(vertical as Vertical)) {
    res.status(400).json({
      error: `vertical must be one of: ${VERTICALS.join(", ")}`,
    });
    return;
  }

  try {
    const places = await searchNearby(
      city.trim(),
      vertical as Vertical,
      "GA",
      Math.min(typeof limit === "number" ? limit : 20, 20),
    );

    const msa = inferMsa(city);
    const businesses = [];
    for (const p of places) {
      const business = await upsertBusinessFromPlace({
        name: p.name,
        vertical: vertical as Vertical,
        city: city.trim(),
        msa,
        website_url: p.website ?? null,
        phone: p.formatted_phone_number ?? p.international_phone_number ?? null,
        gbp_place_id: p.place_id,
        rating: p.rating ?? null,
        review_count: p.user_ratings_total ?? null,
        lat: p.geometry?.location?.lat ?? null,
        lng: p.geometry?.location?.lng ?? null,
      });
      // Save the search payload too so we have it in raw_signals
      await db.insert(rawSignalsTable).values({
        business_id: business.id,
        source: "google_places",
        payload: p as unknown as Record<string, unknown>,
        expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      });
      await enqueueFullAudit(business.id);
      businesses.push(business);
    }

    res.json({
      discovered: businesses.length,
      businesses,
      configured: Boolean(process.env["GOOGLE_PLACES_API_KEY"]),
    });
  } catch (err) {
    logger.error({ err }, "[audit] discover failed");
    res.status(500).json({ error: "Discovery failed" });
  }
});

// ─── POST /audit/discover/seed-all ──────────────────────────────────────
//
// Convenience endpoint that fans discovery out across every vertical in
// every priority MSA. Each (msa, vertical) pair is run sequentially so we
// don't blow past Google Places rate limits, but the HTTP response returns
// as soon as scheduling is done — discovery itself happens inline (each
// pair calls Places once and enqueues per-business audit jobs).
router.post(
  "/audit/discover/seed-all",
  async (req: Request, res: Response) => {
    const { limit, msas } = req.body as {
      limit?: number;
      msas?: string[];
    };
    const perVerticalLimit = Math.min(
      typeof limit === "number" && limit > 0 ? limit : 10,
      20,
    );
    const targetMsas: Msa[] = Array.isArray(msas) && msas.length > 0
      ? (msas.filter((m): m is Msa => (MSAS as readonly string[]).includes(m)))
      : ([...MSAS] as Msa[]);

    if (targetMsas.length === 0) {
      res.status(400).json({ error: "no valid msas supplied" });
      return;
    }

    const results: Array<{
      msa: Msa;
      vertical: Vertical;
      discovered: number;
      error?: string;
    }> = [];
    let totalDiscovered = 0;

    for (const msa of targetMsas) {
      const city = MSA_SEED_CITIES[msa];
      for (const vertical of VERTICALS) {
        try {
          const places = await searchNearby(
            city,
            vertical,
            "GA",
            perVerticalLimit,
          );
          let count = 0;
          for (const p of places) {
            const business = await upsertBusinessFromPlace({
              name: p.name,
              vertical,
              city,
              msa,
              website_url: p.website ?? null,
              phone:
                p.formatted_phone_number ?? p.international_phone_number ?? null,
              gbp_place_id: p.place_id,
              rating: p.rating ?? null,
              review_count: p.user_ratings_total ?? null,
              lat: p.geometry?.location?.lat ?? null,
              lng: p.geometry?.location?.lng ?? null,
            });
            await db.insert(rawSignalsTable).values({
              business_id: business.id,
              source: "google_places",
              payload: p as unknown as Record<string, unknown>,
              expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
            });
            await enqueueFullAudit(business.id);
            count++;
          }
          totalDiscovered += count;
          results.push({ msa, vertical, discovered: count });
        } catch (err) {
          logger.error(
            { err, msa, vertical },
            "[audit] seed-all leg failed",
          );
          results.push({
            msa,
            vertical,
            discovered: 0,
            error: (err as Error).message,
          });
        }
      }
    }

    res.json({
      discovered: totalDiscovered,
      legs: results,
      configured: Boolean(process.env["GOOGLE_PLACES_API_KEY"]),
    });
  },
);

// ─── GET /audit/businesses ──────────────────────────────────────────────

router.get("/audit/businesses", async (req: Request, res: Response) => {
  const {
    vertical,
    city,
    msa,
    min_score,
    min_rating,
    status,
    tracking_missing,
    ads_detected,
  } = req.query;
  try {
    const rows = await listBusinesses({
      vertical:
        typeof vertical === "string" && VERTICALS.includes(vertical as Vertical)
          ? (vertical as Vertical)
          : undefined,
      city: typeof city === "string" ? city : undefined,
      msa:
        typeof msa === "string" && (MSAS as readonly string[]).includes(msa)
          ? msa
          : undefined,
      minScore:
        typeof min_score === "string" ? Number(min_score) || undefined : undefined,
      minRating:
        typeof min_rating === "string"
          ? Number(min_rating) || undefined
          : undefined,
      status: typeof status === "string" ? status : undefined,
      trackingMissing: tracking_missing === "1" || tracking_missing === "true",
      adsDetected: ads_detected === "1" || ads_detected === "true",
    });
    const jobCounts = await getJobCountsByBusiness(rows.map((r) => r.id));
    res.json({
      items: rows.map((r) => ({
        ...r,
        jobs: jobCounts.get(r.id) ?? { queued: 0, running: 0, done: 0, failed: 0 },
      })),
    });
  } catch (err) {
    logger.error({ err }, "[audit] list businesses failed");
    res.status(500).json({ error: "Failed to list businesses" });
  }
});

// ─── GET /audit/businesses/:id ──────────────────────────────────────────

router.get(
  "/audit/businesses/:id",
  async (req: Request, res: Response) => {
    const id = req.params["id"] as string;
    if (!id) {
      res.status(400).json({ error: "id required" });
      return;
    }
    try {
      const business = await getBusinessById(id);
      if (!business) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      const [audit, jobs, signalsRows, contacts, outreach] = await Promise.all([
        getLatestAudit(id),
        getJobStatusForBusiness(id),
        db
          .select()
          .from(rawSignalsTable)
          .where(eq(rawSignalsTable.business_id, id))
          .orderBy(desc(rawSignalsTable.fetched_at))
          .limit(20),
        listContacts(id),
        listOutreach(id),
      ]);
      // Latest signal per source
      const signals: Record<string, unknown> = {};
      for (const s of signalsRows) {
        if (!(s.source in signals)) signals[s.source] = s.payload;
      }
      res.json({ business, audit, jobs, signals, contacts, outreach });
    } catch (err) {
      logger.error({ err }, "[audit] get business failed");
      res.status(500).json({ error: "Failed to load business" });
    }
  },
);

// ─── POST /audit/businesses/:id/refresh ─────────────────────────────────

router.post(
  "/audit/businesses/:id/refresh",
  async (req: Request, res: Response) => {
    const id = req.params["id"] as string;
    if (!id) {
      res.status(400).json({ error: "id required" });
      return;
    }
    try {
      const business = await getBusinessById(id);
      if (!business) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      await enqueueFullAudit(id);
      res.json({ ok: true });
    } catch (err) {
      logger.error({ err }, "[audit] refresh failed");
      res.status(500).json({ error: "Failed to refresh" });
    }
  },
);

// ─── PATCH /audit/businesses/:id (status / notes) ───────────────────────

router.patch(
  "/audit/businesses/:id",
  async (req: Request, res: Response) => {
    const id = req.params["id"] as string;
    if (!id) {
      res.status(400).json({ error: "id required" });
      return;
    }
    const { pipeline_status } = req.body as { pipeline_status?: string };
    if (!pipeline_status) {
      res.status(400).json({ error: "pipeline_status required" });
      return;
    }
    try {
      const updated = await updatePipelineStatus(id, pipeline_status);
      if (!updated) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      if (pipeline_status === "discovery_booked") {
        const audit = await getLatestAudit(id);
        // fire and forget so the API responds fast
        void syncBusinessToNotion(updated, audit);
      }
      res.json({ business: updated });
    } catch (err) {
      logger.error({ err }, "[audit] update status failed");
      res.status(500).json({ error: "Failed to update" });
    }
  },
);

// ─── GET /audit/templates ───────────────────────────────────────────────

router.get("/audit/templates", (_req: Request, res: Response) => {
  res.json({
    templates: Object.entries(TEMPLATES).map(([key, t]) => ({
      key,
      label: t.label,
    })),
  });
});

// ─── POST /audit/outreach/draft ─────────────────────────────────────────

router.post(
  "/audit/outreach/draft",
  async (req: Request, res: Response) => {
    const { business_id, template_key, owner_first_name, sender_first_name, sender_phone } =
      req.body as {
        business_id?: string;
        template_key?: string;
        owner_first_name?: string;
        sender_first_name?: string;
        sender_phone?: string;
      };
    if (!business_id || !template_key) {
      res.status(400).json({ error: "business_id and template_key required" });
      return;
    }
    if (!(template_key in TEMPLATES)) {
      res.status(400).json({ error: "unknown template_key" });
      return;
    }
    try {
      const business = await getBusinessById(business_id);
      if (!business) {
        res.status(404).json({ error: "Business not found" });
        return;
      }
      const audit = await getLatestAudit(business_id);
      const rendered = renderTemplate(
        template_key as TemplateKey,
        business,
        audit,
        { owner_first_name, sender_first_name, sender_phone },
      );
      res.json(rendered);
    } catch (err) {
      logger.error({ err }, "[audit] draft failed");
      res.status(500).json({ error: "Failed to draft outreach" });
    }
  },
);

// ─── POST /audit/outreach ───────────────────────────────────────────────
//
// Two modes:
//   { send: false } (or omitted) — log a drafted/manual outreach attempt.
//                                  Status is "sent" (the admin handled the
//                                  actual send themselves).
//   { send: true,  to_email, subject } — actually send via SendGrid.
//                                  Returns 412 if email is not configured.

router.post("/audit/outreach", async (req: Request, res: Response) => {
  const {
    business_id,
    template_key,
    subject,
    body,
    channel,
    to_email,
    contact_id,
    send,
  } = req.body as {
    business_id?: string;
    template_key?: string;
    subject?: string;
    body?: string;
    channel?: string;
    to_email?: string;
    contact_id?: string | null;
    send?: boolean;
  };

  if (!business_id || !body) {
    res.status(400).json({ error: "business_id and body required" });
    return;
  }

  try {
    const business = await getBusinessById(business_id);
    if (!business) {
      res.status(404).json({ error: "Business not found" });
      return;
    }

    // ── send path ──────────────────────────────────────────────────────
    if (send) {
      if (!to_email || !/.+@.+\..+/.test(to_email)) {
        res.status(400).json({ error: "Valid to_email required when send=true" });
        return;
      }
      if (!subject || subject.trim().length === 0) {
        res.status(400).json({ error: "subject required when send=true" });
        return;
      }
      if (!isEmailConfigured()) {
        res.status(412).json({
          error:
            "Email sending not configured. Set SENDGRID_API_KEY and OUTREACH_FROM_EMAIL.",
        });
        return;
      }

      const from = getFromAddress();
      // Insert the row first so we have the id to thread through custom_args
      const attempt = await recordOutreach({
        business_id,
        contact_id: contact_id ?? null,
        channel: channel ?? "email",
        template_key: template_key ?? "manual",
        subject,
        body,
        to_email,
        from_email: from?.email ?? null,
        provider: "sendgrid",
        status: "queued",
      });

      const result = await sendOutreachEmail({
        to: to_email,
        subject,
        body,
        outreachId: attempt.id,
        businessId: business_id,
      });

      if (result.ok) {
        // Update the row with provider message id + sent timestamp
        await db
          .update(outreachAttemptsTable)
          .set({
            status: "sent",
            sent_at: new Date(),
            provider_message_id: result.messageId,
          })
          .where(eq(outreachAttemptsTable.id, attempt.id));

        if (
          business.pipeline_status === "identified" ||
          business.pipeline_status === "audited"
        ) {
          await updatePipelineStatus(business_id, "outreach_sent");
        }

        res.json({ sent: true, attempt_id: attempt.id });
        return;
      }

      // Failure — mark the row failed and surface the error
      await db
        .update(outreachAttemptsTable)
        .set({
          status: "failed",
          bounce_reason:
            "skipped" in result && result.skipped
              ? result.reason
              : "error" in result
                ? result.error
                : "unknown error",
        })
        .where(eq(outreachAttemptsTable.id, attempt.id));

      res.status(502).json({
        error:
          "skipped" in result && result.skipped
            ? result.reason
            : "error" in result
              ? result.error
              : "Send failed",
        attempt_id: attempt.id,
      });
      return;
    }

    // ── log-only path (existing behavior) ──────────────────────────────
    const attempt = await recordOutreach({
      business_id,
      contact_id: contact_id ?? null,
      channel: channel ?? "email",
      template_key: template_key ?? "manual",
      subject: subject ?? null,
      body,
      to_email: to_email ?? null,
      status: "sent",
      sent_at: new Date(),
    });
    if (
      business.pipeline_status === "identified" ||
      business.pipeline_status === "audited"
    ) {
      await updatePipelineStatus(business_id, "outreach_sent");
    }
    res.json({ attempt });
  } catch (err) {
    logger.error({ err }, "[audit] outreach failed");
    res.status(500).json({ error: "Failed to record outreach" });
  }
});

// ─── POST /audit/outreach/:id/replied ───────────────────────────────────
// Manual "they wrote back" button. Bumps pipeline_status to "replied".

router.post(
  "/audit/outreach/:id/replied",
  async (req: Request, res: Response) => {
    const id = req.params["id"] as string;
    const { reply_text } = req.body as { reply_text?: string };
    if (!id) {
      res.status(400).json({ error: "id required" });
      return;
    }
    try {
      const row = await markOutreachReplied(id, reply_text ?? null);
      if (!row) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      const business = await getBusinessById(row.business_id);
      if (
        business &&
        ["identified", "audited", "outreach_sent", "contacted"].includes(
          business.pipeline_status,
        )
      ) {
        await updatePipelineStatus(row.business_id, "replied");
      }
      res.json({ attempt: row });
    } catch (err) {
      logger.error({ err }, "[audit] mark replied failed");
      res.status(500).json({ error: "Failed to mark replied" });
    }
  },
);

// ─── POST /audit/outreach/:id/bounced ───────────────────────────────────
// Manual override — useful when SendGrid webhooks aren't wired up yet.

router.post(
  "/audit/outreach/:id/bounced",
  async (req: Request, res: Response) => {
    const id = req.params["id"] as string;
    const { reason } = req.body as { reason?: string };
    if (!id) {
      res.status(400).json({ error: "id required" });
      return;
    }
    try {
      const row = await markOutreachBouncedById(id, reason ?? "manual_mark");
      if (!row) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      res.json({ attempt: row });
    } catch (err) {
      logger.error({ err }, "[audit] mark bounced failed");
      res.status(500).json({ error: "Failed to mark bounced" });
    }
  },
);

export default router;
