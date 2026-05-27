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
} from "../audit/repo";
import { enqueueFullAudit } from "../audit/worker";
import { syncBusinessToNotion } from "../audit/notion-sync";
import {
  TEMPLATES,
  renderTemplate,
  type TemplateKey,
} from "../audit/templates";
import { VERTICALS, type Vertical } from "../audit/types";
import { db, rawSignalsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";

const router: IRouter = Router();

router.use("/audit", requireAdmin);

const ATLANTA_CITIES = new Set(
  [
    "atlanta",
    "marietta",
    "alpharetta",
    "roswell",
    "duluth",
    "sandy springs",
    "cumming",
    "norcross",
    "lawrenceville",
    "smyrna",
    "decatur",
    "kennesaw",
    "johns creek",
    "dunwoody",
    "tucker",
    "brookhaven",
  ].map((c) => c.toLowerCase()),
);

function inferMsa(city: string): string | null {
  const c = city.toLowerCase();
  if (ATLANTA_CITIES.has(c)) return "metro_atlanta";
  if (c === "augusta") return "augusta";
  return null;
}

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

// ─── GET /audit/businesses ──────────────────────────────────────────────

router.get("/audit/businesses", async (req: Request, res: Response) => {
  const {
    vertical,
    city,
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

router.post("/audit/outreach", async (req: Request, res: Response) => {
  const { business_id, template_key, body, channel } = req.body as {
    business_id?: string;
    template_key?: string;
    body?: string;
    channel?: string;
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
    const attempt = await recordOutreach({
      business_id,
      contact_id: null,
      channel: channel ?? "email",
      template_key: template_key ?? "manual",
      body,
    });
    // Bump pipeline status if it's still pre-outreach
    if (
      business.pipeline_status === "identified" ||
      business.pipeline_status === "audited"
    ) {
      await updatePipelineStatus(business_id, "outreach_sent");
    }
    res.json({ attempt });
  } catch (err) {
    logger.error({ err }, "[audit] log outreach failed");
    res.status(500).json({ error: "Failed to log outreach" });
  }
});

export default router;
