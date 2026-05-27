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
  createSequenceEnrollment,
  getActiveSequenceForBusiness,
  listSequencesForBusiness,
  stopSequenceById,
} from "../audit/repo";
import { SEQUENCE_STEPS } from "../audit/sequences";
import { runSequenceTickNow } from "../audit/worker";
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
import {
  db,
  rawSignalsTable,
  outreachAttemptsTable,
  businessesTable,
  contactsTable,
  auditsTable,
} from "@workspace/db";
import { desc, eq, like } from "drizzle-orm";
import {
  SAMPLE_HVAC_FIXTURES,
  SEED_HVAC_PLACE_ID_PREFIX,
} from "../audit/sample-hvac-fixtures";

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

// ─── Seed-all background job machinery ──────────────────────────────────
//
// Seeding fans 24 Google Places queries out sequentially, which can take
// 30s+. Rather than blocking the HTTP response, we kick the work off in
// the background and let the dashboard poll a job snapshot for per-leg
// progress, failure reasons, and cancel/retry affordances.

type LegStatus = "pending" | "running" | "done" | "failed" | "cancelled";

interface SeedLeg {
  msa: Msa;
  vertical: Vertical;
  status: LegStatus;
  discovered: number;
  error?: string;
  started_at?: string;
  finished_at?: string;
}

interface SeedJob {
  id: string;
  state: "running" | "done" | "cancelled";
  created_at: string;
  finished_at?: string;
  configured: boolean;
  limit: number;
  legs: SeedLeg[];
  cancelled: boolean;
  total_discovered: number;
}

const seedJobs = new Map<string, SeedJob>();

function pruneSeedJobs() {
  // Keep finished jobs around for an hour so a slow client can still read
  // the final state, then evict.
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const [id, j] of seedJobs) {
    if (j.state !== "running" && new Date(j.created_at).getTime() < cutoff) {
      seedJobs.delete(id);
    }
  }
}

function snapshotSeedJob(job: SeedJob): SeedJob {
  return {
    ...job,
    legs: job.legs.map((l) => ({ ...l })),
  };
}

async function runDiscoveryLeg(
  msa: Msa,
  vertical: Vertical,
  limit: number,
): Promise<{ discovered: number; error?: string }> {
  try {
    const city = MSA_SEED_CITIES[msa];
    const places = await searchNearby(city, vertical, "GA", limit);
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
    return { discovered: count };
  } catch (err) {
    logger.error({ err, msa, vertical }, "[audit] discovery leg failed");
    return { discovered: 0, error: (err as Error).message };
  }
}

async function processSeedJob(job: SeedJob): Promise<void> {
  for (const leg of job.legs) {
    if (job.cancelled) {
      if (leg.status === "pending") leg.status = "cancelled";
      continue;
    }
    // Skip anything that isn't still pending — a leg may have been
    // individually cancelled, or retried out-of-band by the dashboard
    // while we were processing earlier legs.
    if (leg.status !== "pending") continue;
    leg.status = "running";
    leg.started_at = new Date().toISOString();
    const r = await runDiscoveryLeg(leg.msa, leg.vertical, job.limit);
    leg.discovered = r.discovered;
    if (r.error) {
      leg.status = "failed";
      leg.error = r.error;
    } else {
      leg.status = "done";
      job.total_discovered += r.discovered;
    }
    leg.finished_at = new Date().toISOString();
  }
  job.state = job.cancelled ? "cancelled" : "done";
  job.finished_at = new Date().toISOString();
}

// ─── POST /audit/discover/seed-all ──────────────────────────────────────
//
// Starts a background seeding job and returns the initial job snapshot.
// The client polls GET /audit/discover/seed-all/:id for live progress.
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

    pruneSeedJobs();

    const legs: SeedLeg[] = [];
    for (const msa of targetMsas) {
      for (const vertical of VERTICALS) {
        legs.push({ msa, vertical, status: "pending", discovered: 0 });
      }
    }

    const job: SeedJob = {
      id: (globalThis.crypto?.randomUUID?.() ??
        `seed_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`),
      state: "running",
      created_at: new Date().toISOString(),
      configured: Boolean(process.env["GOOGLE_PLACES_API_KEY"]),
      limit: perVerticalLimit,
      legs,
      cancelled: false,
      total_discovered: 0,
    };
    seedJobs.set(job.id, job);

    // Fire-and-forget. Errors inside processSeedJob are caught per-leg.
    void processSeedJob(job).catch((err) => {
      logger.error({ err, jobId: job.id }, "[audit] seed job crashed");
      job.state = "done";
      job.finished_at = new Date().toISOString();
    });

    res.json(snapshotSeedJob(job));
  },
);

// ─── GET /audit/discover/seed-all/:id ───────────────────────────────────

router.get(
  "/audit/discover/seed-all/:id",
  (req: Request, res: Response) => {
    const id = req.params["id"] as string;
    const job = seedJobs.get(id);
    if (!job) {
      res.status(404).json({ error: "Seed job not found or expired" });
      return;
    }
    res.json(snapshotSeedJob(job));
  },
);

// ─── POST /audit/discover/seed-all/:id/cancel ───────────────────────────

router.post(
  "/audit/discover/seed-all/:id/cancel",
  (req: Request, res: Response) => {
    pruneSeedJobs();
    const id = req.params["id"] as string;
    const job = seedJobs.get(id);
    if (!job) {
      res.status(404).json({ error: "Seed job not found or expired" });
      return;
    }
    if (job.state === "running") {
      job.cancelled = true;
    }
    res.json(snapshotSeedJob(job));
  },
);

// ─── POST /audit/discover/seed-all/:id/legs/:msa/:vertical/cancel ───────
//
// Cancel a single still-pending leg without halting the rest of the job.
// A leg that is already running, done, failed, or cancelled is left as-is
// (we can't safely abort an in-flight Places request mid-call).

router.post(
  "/audit/discover/seed-all/:id/legs/:msa/:vertical/cancel",
  (req: Request, res: Response) => {
    const id = req.params["id"] as string;
    const msa = req.params["msa"] as string;
    const vertical = req.params["vertical"] as string;
    const job = seedJobs.get(id);
    if (!job) {
      res.status(404).json({ error: "Seed job not found or expired" });
      return;
    }
    const leg = job.legs.find(
      (l) => l.msa === msa && l.vertical === vertical,
    );
    if (!leg) {
      res.status(404).json({ error: "Leg not found" });
      return;
    }
    if (leg.status === "pending") {
      leg.status = "cancelled";
      leg.finished_at = new Date().toISOString();
    }
    res.json(snapshotSeedJob(job));
  },
);

// ─── POST /audit/discover/seed-all/:id/legs/:msa/:vertical/retry ────────
//
// Re-run a single leg inside an existing job and update the job snapshot
// so the dashboard's progress card stays consistent. Used by the per-leg
// retry button.

router.post(
  "/audit/discover/seed-all/:id/legs/:msa/:vertical/retry",
  async (req: Request, res: Response) => {
    const id = req.params["id"] as string;
    const msaParam = req.params["msa"] as string;
    const verticalParam = req.params["vertical"] as string;
    const job = seedJobs.get(id);
    if (!job) {
      res.status(404).json({ error: "Seed job not found or expired" });
      return;
    }
    if (!(MSAS as readonly string[]).includes(msaParam)) {
      res.status(400).json({ error: "invalid msa" });
      return;
    }
    if (!VERTICALS.includes(verticalParam as Vertical)) {
      res.status(400).json({ error: "invalid vertical" });
      return;
    }
    const leg = job.legs.find(
      (l) => l.msa === msaParam && l.vertical === verticalParam,
    );
    if (!leg) {
      res.status(404).json({ error: "Leg not found" });
      return;
    }
    if (leg.status === "running" || leg.status === "pending") {
      res.status(409).json({
        error:
          leg.status === "running"
            ? "Leg is already running"
            : "Leg is still queued — wait for the job to reach it",
      });
      return;
    }

    // Roll back the previous result, mark running, re-execute.
    if (leg.status === "done") {
      job.total_discovered = Math.max(
        0,
        job.total_discovered - leg.discovered,
      );
    }
    leg.status = "running";
    leg.discovered = 0;
    leg.error = undefined;
    leg.started_at = new Date().toISOString();
    leg.finished_at = undefined;

    const r = await runDiscoveryLeg(
      msaParam as Msa,
      verticalParam as Vertical,
      job.limit,
    );
    leg.discovered = r.discovered;
    if (r.error) {
      leg.status = "failed";
      leg.error = r.error;
    } else {
      leg.status = "done";
      job.total_discovered += r.discovered;
    }
    leg.finished_at = new Date().toISOString();

    res.json(snapshotSeedJob(job));
  },
);

// ─── POST /audit/discover/leg ───────────────────────────────────────────
//
// Run a single (msa, vertical) leg synchronously, outside any job
// context. Kept for ad-hoc one-off discovery from tooling/scripts.
router.post("/audit/discover/leg", async (req: Request, res: Response) => {
  const { msa, vertical, limit } = req.body as {
    msa?: string;
    vertical?: string;
    limit?: number;
  };
  if (!msa || !(MSAS as readonly string[]).includes(msa)) {
    res
      .status(400)
      .json({ error: `msa must be one of: ${MSAS.join(", ")}` });
    return;
  }
  if (!vertical || !VERTICALS.includes(vertical as Vertical)) {
    res
      .status(400)
      .json({ error: `vertical must be one of: ${VERTICALS.join(", ")}` });
    return;
  }
  const perLimit = Math.min(
    typeof limit === "number" && limit > 0 ? limit : 10,
    20,
  );
  const r = await runDiscoveryLeg(msa as Msa, vertical as Vertical, perLimit);
  res.json({
    msa,
    vertical,
    discovered: r.discovered,
    error: r.error,
    configured: Boolean(process.env["GOOGLE_PLACES_API_KEY"]),
  });
});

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
      const [audit, jobs, signalsRows, contacts, outreach, sequences] =
        await Promise.all([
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
          listSequencesForBusiness(id),
        ]);
      // Latest signal per source
      const signals: Record<string, unknown> = {};
      for (const s of signalsRows) {
        if (!(s.source in signals)) signals[s.source] = s.payload;
      }
      res.json({
        business,
        audit,
        jobs,
        signals,
        contacts,
        outreach,
        sequences,
      });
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

// ─── POST /audit/outreach/sequence ──────────────────────────────────────
//
// Enroll a business in the fixed 3-touch drip sequence. The first touch
// is scheduled for `now` and processed inline by the worker tick fired
// immediately after enrollment — subsequent touches are picked up by the
// hourly scheduler.

router.post(
  "/audit/outreach/sequence",
  async (req: Request, res: Response) => {
    const { business_id, to_email, contact_id } = req.body as {
      business_id?: string;
      to_email?: string;
      contact_id?: string | null;
    };
    if (!business_id) {
      res.status(400).json({ error: "business_id required" });
      return;
    }
    if (!isEmailConfigured()) {
      res.status(412).json({
        error:
          "Email sending not configured. Set SENDGRID_API_KEY and OUTREACH_FROM_EMAIL.",
      });
      return;
    }
    try {
      const business = await getBusinessById(business_id);
      if (!business) {
        res.status(404).json({ error: "Business not found" });
        return;
      }
      if (
        business.pipeline_status === "closed" ||
        business.pipeline_status === "dropped"
      ) {
        res.status(409).json({
          error: `Cannot enroll a ${business.pipeline_status} business`,
        });
        return;
      }
      const existing = await getActiveSequenceForBusiness(business_id);
      if (existing) {
        res.status(409).json({
          error: "Business already has an active sequence",
          sequence: existing,
        });
        return;
      }

      // Resolve recipient — body wins, else first valid contact.
      let resolvedEmail = to_email ?? null;
      let resolvedContactId = contact_id ?? null;
      if (!resolvedEmail) {
        const contacts = await listContacts(business_id);
        const pick = contacts.find(
          (c) => c.email_valid && c.email && /.+@.+\..+/.test(c.email),
        );
        if (pick) {
          resolvedEmail = pick.email;
          resolvedContactId = pick.id;
        }
      }
      if (!resolvedEmail || !/.+@.+\..+/.test(resolvedEmail)) {
        res.status(400).json({
          error: "No valid recipient email available",
        });
        return;
      }

      const firstStep = SEQUENCE_STEPS[0]!;
      const enrollment = await createSequenceEnrollment({
        business_id,
        contact_id: resolvedContactId,
        to_email: resolvedEmail,
        template_key: firstStep.template_key,
        day_offset: firstStep.day_offset,
        next_send_at: new Date(),
      });

      // Kick the scheduler so the first touch goes out without waiting on
      // the hourly tick. Errors here are non-fatal — the next scheduled
      // tick will pick it up.
      void runSequenceTickNow().catch((err) =>
        logger.error({ err }, "[audit] inline sequence tick failed"),
      );

      res.json({ sequence: enrollment });
    } catch (err) {
      logger.error({ err }, "[audit] sequence enroll failed");
      res.status(500).json({ error: "Failed to enroll in sequence" });
    }
  },
);

// ─── POST /audit/outreach/sequence/:id/stop ─────────────────────────────

router.post(
  "/audit/outreach/sequence/:id/stop",
  async (req: Request, res: Response) => {
    const id = req.params["id"] as string;
    const { reason } = req.body as { reason?: string };
    if (!id) {
      res.status(400).json({ error: "id required" });
      return;
    }
    try {
      await stopSequenceById(id, reason ?? "manual_stop");
      res.json({ ok: true });
    } catch (err) {
      logger.error({ err }, "[audit] stop sequence failed");
      res.status(500).json({ error: "Failed to stop sequence" });
    }
  },
);

// ─── POST /audit/admin/seed-sample-hvac ─────────────────────────────────
//
// Inserts ~12 realistic Metro Atlanta HVAC fixtures directly into the
// businesses/contacts/audits tables (no Google Places call, no PSI /
// wappalyzer worker enqueue). Idempotent via the synthetic
// `seed:hvac:` gbp_place_id prefix — re-clicking the dashboard button
// returns `{ inserted: 0, skipped: 12 }`.
router.post(
  "/audit/admin/seed-sample-hvac",
  async (_req: Request, res: Response) => {
    let inserted = 0;
    let skipped = 0;
    try {
      for (const fx of SAMPLE_HVAC_FIXTURES) {
        // Per-fixture transaction so a single failing fixture doesn't
        // leave half-inserted child rows behind.
        await db.transaction(async (tx) => {
          // Race-safe upsert: ON CONFLICT DO NOTHING returns no row when
          // the fixture already exists; we then look it up and self-heal
          // any missing contact/audit children (in case a prior run
          // crashed between the inserts).
          const insertedRows = await tx
            .insert(businessesTable)
            .values({
              name: fx.business.name,
              vertical: fx.business.vertical,
              city: fx.business.city,
              state: fx.business.state,
              msa: fx.business.msa,
              website_url: fx.business.website_url,
              phone: fx.business.phone,
              gbp_place_id: fx.business.gbp_place_id,
              rating: fx.business.rating.toString(),
              review_count: fx.business.review_count,
              lat: fx.business.lat?.toString() ?? null,
              lng: fx.business.lng?.toString() ?? null,
              pipeline_status: fx.business.pipeline_status,
              is_test: true,
            })
            .onConflictDoNothing({ target: businessesTable.gbp_place_id })
            .returning({ id: businessesTable.id });

          let businessId: string;
          const isNew = insertedRows.length > 0;
          if (isNew) {
            businessId = insertedRows[0]!.id;
            inserted++;
          } else {
            const [row] = await tx
              .select({ id: businessesTable.id })
              .from(businessesTable)
              .where(eq(businessesTable.gbp_place_id, fx.business.gbp_place_id))
              .limit(1);
            if (!row) return; // shouldn't happen
            businessId = row.id;
            skipped++;
          }

          // Insert contact only if this business has none yet (self-heal
          // on reruns where a prior crash left a business without its
          // contact).
          const existingContacts = await tx
            .select({ id: contactsTable.id })
            .from(contactsTable)
            .where(eq(contactsTable.business_id, businessId))
            .limit(1);
          if (existingContacts.length === 0) {
            await tx.insert(contactsTable).values({
              business_id: businessId,
              first_name: fx.contact.first_name,
              last_name: fx.contact.last_name,
              role: fx.contact.role,
              email: fx.contact.email,
              phone: fx.contact.phone,
              source: "manual",
              is_test: true,
            });
          }

          if (fx.audit) {
            const existingAudit = await tx
              .select({ id: auditsTable.id })
              .from(auditsTable)
              .where(eq(auditsTable.business_id, businessId))
              .limit(1);
            if (existingAudit.length === 0) {
              await tx.insert(auditsTable).values({
                business_id: businessId,
                opportunity_score: fx.audit.opportunity_score,
                sub_scores: fx.audit.sub_scores,
                talking_points: fx.audit.talking_points,
                incubation_difficulty: fx.audit.incubation_difficulty,
              });
            }
          }
        });
      }

      const total = await db
        .select({ id: businessesTable.id })
        .from(businessesTable)
        .where(like(businessesTable.gbp_place_id, `${SEED_HVAC_PLACE_ID_PREFIX}%`));

      logger.info(
        { inserted, skipped, total: total.length, prefix: SEED_HVAC_PLACE_ID_PREFIX },
        "[audit] seeded sample HVAC businesses",
      );

      res.json({ inserted, skipped, total: total.length });
    } catch (err) {
      logger.error({ err, inserted, skipped }, "[audit] seed-sample-hvac failed");
      res.status(500).json({ error: "Failed to seed sample HVAC leads" });
    }
  },
);

export default router;
