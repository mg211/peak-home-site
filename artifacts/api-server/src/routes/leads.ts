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
import type { AuthUser } from "@workspace/api-zod";
import { logger } from "../lib/logger";
import { getAllLeads } from "../database/leads-repo";

const router: IRouter = Router();

/**
 * Comma-separated allowlist of emails permitted to view the admin
 * dashboard. Configured via the ADMIN_EMAILS env var. Comparison is
 * case-insensitive. If the env var is unset, no one is allowed in —
 * fail closed.
 */
function getAdminEmails(): Set<string> {
  const raw = process.env["ADMIN_EMAILS"] ?? "";
  return new Set(
    raw
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

function isAllowedAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminEmails().has(email.toLowerCase());
}

router.get("/admin/leads", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const user = req.user as AuthUser;
  if (!isAllowedAdmin(user.email)) {
    logger.warn(
      { user_id: user.id, email: user.email },
      "Admin access denied — email not on ADMIN_EMAILS allowlist",
    );
    res.status(403).json({ error: "Forbidden" });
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
