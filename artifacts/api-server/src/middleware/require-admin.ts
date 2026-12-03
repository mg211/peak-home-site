import type { Request, Response, NextFunction } from "express";

// Keep the existing login and ADMIN_EMAILS allowlist; no seed-key bypass.
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const emails = (process.env.ADMIN_EMAILS ?? "")
    .split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!req.user.email || !emails.includes(req.user.email.toLowerCase())) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}
