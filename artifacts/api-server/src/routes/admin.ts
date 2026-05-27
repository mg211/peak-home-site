/**
 * Admin Dashboard Routes
 * =======================
 *
 * Backs the six sections of the `/admin` lead-intelligence dashboard.
 * Every endpoint is gated by `requireAdmin` and reads straight from
 * Postgres — no caching, no in-memory aggregation.
 *
 *   GET /api/admin/overview        → KPI cards
 *   GET /api/admin/feed            → live lead activity feed (polled)
 *   GET /api/admin/campaigns       → leads grouped by utm_campaign
 *   GET /api/admin/landing-pages   → landing page sessions + leads + CVR
 *   GET /api/admin/sessions        → recent tracking_sessions rows
 *   GET /api/admin/sources         → leads grouped by utm_source (chart)
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";
import { requireAdmin } from "../middleware/require-admin";
import {
  getCampaignBreakdown,
  getLeadCount,
  getLeadCountByType,
  getLeadsByLandingPage,
  getLeadsBySource,
  getRecentLeads,
  getTopCampaign,
  getTopLandingPage,
} from "../database/leads-repo";
import {
  getLandingPageSessionCounts,
  getRecentSessions,
  getSessionCount,
} from "../database/sessions-repo";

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
    res.json({
      total_leads: totalLeads,
      total_sessions: totalSessions,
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
    const items = await getCampaignBreakdown();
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
      .sort((a, b) => b.sessions - a.sessions);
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

router.get("/admin/sources", async (_req: Request, res: Response) => {
  try {
    const items = await getLeadsBySource();
    res.json({ items });
  } catch (err) {
    logger.error({ err }, "Failed to load lead-source breakdown");
    res.status(500).json({ error: "Failed to load sources" });
  }
});

export default router;
