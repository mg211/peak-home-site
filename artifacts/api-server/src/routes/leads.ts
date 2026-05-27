/**
 * Admin Leads Routes
 * ===================
 *
 * GET /api/admin/leads  → returns every lead row, newest first.
 *
 * Powers the `/admin/leads` dashboard on the marketing site.
 *
 * Requires an authenticated session. Unauthenticated requests get a 401
 * so the dashboard can redirect to the login flow.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";
import { getAllLeads } from "../database/leads-repo";

const router: IRouter = Router();

router.get("/admin/leads", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const leads = await getAllLeads();
    res.json({ count: leads.length, leads });
  } catch (err) {
    logger.error({ err }, "Failed to load leads for admin dashboard");
    res.status(500).json({ error: "Failed to load leads" });
  }
});

export default router;
