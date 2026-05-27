/**
 * requireAdmin middleware
 * ========================
 *
 * Enforces the same auth + allowlist check used by /api/admin/leads on every
 * /api/admin/* endpoint:
 *   - 401 if no Replit Auth session
 *   - 403 if the authenticated user's email isn't on the ADMIN_EMAILS allowlist
 *
 * Allowlist is set via the ADMIN_EMAILS env var (comma-separated, lowercase
 * compared). Empty/unset = nobody allowed (fail closed).
 */

import type { Request, Response, NextFunction } from "express";
import type { AuthUser } from "@workspace/api-zod";
import { logger } from "../lib/logger";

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

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const user = req.user as AuthUser;
  if (!isAllowedAdmin(user.email)) {
    logger.warn(
      { user_id: user.id, email: user.email, path: req.path },
      "Admin access denied — email not on ADMIN_EMAILS allowlist",
    );
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}
