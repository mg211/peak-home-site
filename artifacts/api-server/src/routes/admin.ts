/**
 * Admin Dashboard Routes
 * =======================
 *
 * Backs the six sections of the `/admin` lead-intelligence dashboard.
 * Every endpoint is gated by `requireAdmin` and reads straight from
 * Postgres — no caching, no in-memory aggregation.
 *
 *   GET /api/admin/overview            → KPI cards
 *   GET /api/admin/feed               → live lead activity feed (polled)
 *   GET /api/admin/campaigns          → leads grouped by utm_campaign
 *   GET /api/admin/landing-pages      → landing page sessions + leads + CVR
 *   GET /api/admin/sessions           → recent tracking_sessions rows
 *   GET /api/admin/sources            → leads grouped by utm_source (chart)
 *   GET /api/admin/leads/:id/sessions → session history for a single lead
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";
import { requireAdmin } from "../middleware/require-admin";
import {
  getCampaignBreakdown,
  getLeadCount,
  getLeadCountByType,
  getLeadsByLandingPage,
  getRecentLeads,
  getSourceMediumLeadCounts,
  getTopCampaign,
  getTopLandingPage,
} from "../database/leads-repo";
import {
  getLandingPageSessionCounts,
  getRecentSessions,
  getSessionCount,
  getSessionsByCampaign,
  getSessionsByVisitorId,
  getSourceMediumSessionCounts,
} from "../database/sessions-repo";
import { getLeadById } from "../database/leads-repo";

const router: IRouter = Router();

router.use("/admin", requireAdmin);

router.get("/admin/overview", async (_req: Request, res: Response) => {
  try {
    const [
      totalLeads,
      totalSessions,
      phoneClicks,
      emergencyClicks,
      formLeads,
      topCampaign,
      topLandingPage,
    ] = await Promise.all([
      getLeadCount(),
      getSessionCount(),
      getLeadCountByType("phone_click"),
      getLeadCountByType("emergency_click"),
      getLeadCountByType("form_submit"),
      getTopCampaign(),
      getTopLandingPage(),
    ]);
    const conversionRate =
      totalSessions > 0 ? totalLeads / totalSessions : null;
    res.json({
      total_leads: totalLeads,
      total_sessions: totalSessions,
      conversion_rate: conversionRate,
      phone_click_leads: phoneClicks + emergencyClicks,
      form_leads: formLeads,
      top_campaign: topCampaign,
      top_landing_page: topLandingPage,
    });
  } catch (err) {
    logger.error({ err }, "Failed to load admin overview");
    res.status(500).json({ error: "Failed to load overview" });
  }
});

router.get("/admin/feed", async (_req: Request, res: Response) => {
  try {
    const items = await getRecentLeads(25);
    res.json({ items });
  } catch (err) {
    logger.error({ err }, "Failed to load admin feed");
    res.status(500).json({ error: "Failed to load feed" });
  }
});

router.get("/admin/campaigns", async (_req: Request, res: Response) => {
  try {
    const [leadRows, sessionRows] = await Promise.all([
      getCampaignBreakdown(),
      getSessionsByCampaign(),
    ]);
    const map = new Map<
      string,
      {
        campaign: string;
        sessions: number;
        total: number;
        form_submits: number;
        phone_clicks: number;
        emergency_clicks: number;
      }
    >();
    for (const s of sessionRows) {
      map.set(s.campaign, {
        campaign: s.campaign,
        sessions: s.sessions,
        total: 0,
        form_submits: 0,
        phone_clicks: 0,
        emergency_clicks: 0,
      });
    }
    for (const l of leadRows) {
      const existing = map.get(l.campaign);
      if (existing) {
        existing.total = l.total;
        existing.form_submits = l.form_submits;
        existing.phone_clicks = l.phone_clicks;
        existing.emergency_clicks = l.emergency_clicks;
      } else {
        map.set(l.campaign, {
          campaign: l.campaign,
          sessions: 0,
          total: l.total,
          form_submits: l.form_submits,
          phone_clicks: l.phone_clicks,
          emergency_clicks: l.emergency_clicks,
        });
      }
    }
    const items = Array.from(map.values()).sort((a, b) => b.total - a.total);
    res.json({ items });
  } catch (err) {
    logger.error({ err }, "Failed to load campaign breakdown");
    res.status(500).json({ error: "Failed to load campaigns" });
  }
});

router.get("/admin/landing-pages", async (_req: Request, res: Response) => {
  try {
    const [leadRows, sessionRows] = await Promise.all([
      getLeadsByLandingPage(),
      getLandingPageSessionCounts(),
    ]);
    const map = new Map<
      string,
      { landing_page: string; sessions: number; leads: number }
    >();
    for (const s of sessionRows) {
      map.set(s.landing_page, {
        landing_page: s.landing_page,
        sessions: s.sessions,
        leads: 0,
      });
    }
    for (const l of leadRows) {
      const existing = map.get(l.landing_page);
      if (existing) {
        existing.leads = l.leads;
      } else {
        map.set(l.landing_page, {
          landing_page: l.landing_page,
          sessions: 0,
          leads: l.leads,
        });
      }
    }
    const items = Array.from(map.values())
      .map((row) => ({
        ...row,
        conversion_rate:
          row.sessions > 0 ? row.leads / row.sessions : null,
      }))
      .sort((a, b) => b.leads - a.leads || b.sessions - a.sessions);
    res.json({ items });
  } catch (err) {
    logger.error({ err }, "Failed to load landing-page performance");
    res.status(500).json({ error: "Failed to load landing pages" });
  }
});

router.get("/admin/sessions", async (_req: Request, res: Response) => {
  try {
    const items = await getRecentSessions(50);
    res.json({ items });
  } catch (err) {
    logger.error({ err }, "Failed to load recent sessions");
    res.status(500).json({ error: "Failed to load sessions" });
  }
});

router.get(
  "/admin/leads/:id/sessions",
  async (req: Request, res: Response) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid lead id" });
      return;
    }
    try {
      const lead = await getLeadById(id);
      if (!lead) {
        res.status(404).json({ error: "Lead not found" });
        return;
      }
      if (!lead.visitor_id) {
        res.json({ sessions: [], visitor_id: null });
        return;
      }
      const sessions = await getSessionsByVisitorId(lead.visitor_id);
      res.json({ sessions, visitor_id: lead.visitor_id });
    } catch (err) {
      logger.error({ err, leadId: id }, "Failed to load lead session history");
      res.status(500).json({ error: "Failed to load session history" });
    }
  },
);

/**
 * Bucket a (source, medium) pair into one of the canonical attribution
 * buckets used by the Source Breakdown table.
 *
 *   google/cpc → "google / cpc"
 *   facebook   → "facebook"
 *   organic    → utm_medium === "organic" (typically google/organic)
 *   referral   → utm_medium === "referral"
 *   direct     → no utm_source (or utm_source === "direct")
 *
 * Anything else falls through to "other" so the row set always contains
 * the canonical buckets defined in the task spec, plus a long-tail bucket
 * for everything else.
 */
function bucketSource(
  source: string | null | undefined,
  medium: string | null | undefined,
): string {
  const src = (source ?? "").toLowerCase();
  const med = (medium ?? "").toLowerCase();
  if (!src || src === "direct") return "direct";
  if (med === "organic") return "organic";
  if (med === "referral") return "referral";
  if (src === "google" && med === "cpc") return "google / cpc";
  if (src.startsWith("facebook") || src === "fb" || src === "meta") {
    return "facebook";
  }
  return "other";
}

const SOURCE_BUCKETS = [
  "google / cpc",
  "facebook",
  "direct",
  "organic",
  "referral",
] as const;

router.get("/admin/sources", async (_req: Request, res: Response) => {
  try {
    const [leadRows, sessionRows] = await Promise.all([
      getSourceMediumLeadCounts(),
      getSourceMediumSessionCounts(),
    ]);

    const buckets = new Map<
      string,
      { source: string; sessions: number; leads: number }
    >();
    for (const name of SOURCE_BUCKETS) {
      buckets.set(name, { source: name, sessions: 0, leads: 0 });
    }
    buckets.set("other", { source: "other", sessions: 0, leads: 0 });

    for (const s of sessionRows) {
      const key = bucketSource(s.source, s.medium);
      const row = buckets.get(key)!;
      row.sessions += s.sessions;
    }
    for (const l of leadRows) {
      const key = bucketSource(l.source, l.medium);
      const row = buckets.get(key)!;
      row.leads += l.leads;
    }

    const items = Array.from(buckets.values())
      .filter((row) => row.source !== "other" || row.sessions + row.leads > 0)
      .map((row) => ({
        ...row,
        conversion_rate:
          row.sessions > 0 ? row.leads / row.sessions : null,
      }));

    res.json({ items });
  } catch (err) {
    logger.error({ err }, "Failed to load lead-source breakdown");
    res.status(500).json({ error: "Failed to load sources" });
  }
});

export default router;
