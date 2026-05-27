/**
 * Admin Leads Routes
 * ===================
 *
 * GET /api/admin/leads  → returns every lead row, newest first.
 *
 * Powers the `/admin/leads` dashboard on the marketing site.
 *
 * ⚠️  No authentication yet. The dashboard is gated only by obscurity of
 * the URL. Adding auth (Replit Auth or a shared admin token) is a planned
 * follow-up — see proposed follow-up tasks.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";
import { getAllLeads } from "../database/leads-repo";

const router: IRouter = Router();

router.get("/admin/leads", async (_req: Request, res: Response) => {
  try {
    const leads = await getAllLeads();
    res.json({ count: leads.length, leads });
  } catch (err) {
    logger.error({ err }, "Failed to load leads for admin dashboard");
    res.status(500).json({ error: "Failed to load leads" });
  }
});

export default router;
