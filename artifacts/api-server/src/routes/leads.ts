/**
 * Admin Leads Routes
 * ===================
 *
 * GET /api/admin/leads  → returns every lead row, newest first.
 *
 * Powers the legacy `/admin/leads` table on the marketing site.
 * Gated by `requireAdmin` (Replit Auth + ADMIN_EMAILS allowlist).
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";
import { getAllLeads } from "../database/leads-repo";
import { requireAdmin } from "../middleware/require-admin";

const router: IRouter = Router();

router.get("/admin/leads", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const leads = await getAllLeads();
    res.json({ count: leads.length, leads });
  } catch (err) {
    logger.error({ err }, "Failed to load leads for admin dashboard");
    res.status(500).json({ error: "Failed to load leads" });
  }
});

export default router;
