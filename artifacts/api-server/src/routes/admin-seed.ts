/**
 * Admin Seed Routes
 * ==================
 *
 * POST /api/admin/seed-test-leads
 *   Drives the same 10 seed payloads through the live tracking
 *   endpoints (/api/track-lead and /api/track-phone) over HTTP so the
 *   full ingest path — validation, DB insert, Notion sync, event
 *   forwarding — is exercised end-to-end. Each payload is tagged
 *   is_test=true so the wipe action can target only seed rows.
 *
 *   This is the same path as the CLI script in
 *   scripts/seed-test-leads.ts; the dashboard button calls this
 *   admin-gated route so it inherits Replit Auth.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";
import { requireAdmin } from "../middleware/require-admin";
import { getLeadCount } from "../database/leads-repo";
import {
  SEED_FORM_PAYLOADS,
  SEED_PHONE_PAYLOADS,
} from "../scripts/seed-test-leads";

const router: IRouter = Router();

interface SeedReport {
  kind: "form" | "phone";
  index: number;
  ok: boolean;
  status?: number;
  lead_id?: number;
  error?: string;
}

function originFromRequest(req: Request): string {
  const port = process.env["PORT"] ?? "8080";
  const explicit = process.env["SEED_BASE_URL"];
  if (explicit) return explicit;
  const host = req.get("host");
  const proto = (req.get("x-forwarded-proto") ?? req.protocol ?? "http").split(",")[0]!.trim();
  if (host) return `${proto}://${host}`;
  return `http://127.0.0.1:${port}`;
}

async function postTracking(
  baseUrl: string,
  path: string,
  body: unknown,
): Promise<{ ok: boolean; status: number; lead_id?: number; error?: string }> {
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    let lead_id: number | undefined;
    try {
      const json = (await res.json()) as { lead_id?: number };
      if (typeof json.lead_id === "number") lead_id = json.lead_id;
    } catch {
      // ignore – endpoint may not return JSON in error cases
    }
    return { ok: res.ok, status: res.status, lead_id };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

router.post(
  "/admin/seed-test-leads",
  requireAdmin,
  async (req: Request, res: Response) => {
    const baseUrl = originFromRequest(req);
    const results: SeedReport[] = [];

    for (let i = 0; i < SEED_FORM_PAYLOADS.length; i++) {
      const r = await postTracking(baseUrl, "/api/track-lead", SEED_FORM_PAYLOADS[i]);
      results.push({ kind: "form", index: i, ...r });
    }
    for (let i = 0; i < SEED_PHONE_PAYLOADS.length; i++) {
      const r = await postTracking(baseUrl, "/api/track-phone", SEED_PHONE_PAYLOADS[i]);
      results.push({ kind: "phone", index: i, ...r });
    }

    const passed = results.filter((r) => r.ok).length;
    const failed = results.length - passed;
    const totalAfter = await getLeadCount();

    logger.info(
      { passed, failed, total_leads_after: totalAfter, base_url: baseUrl },
      "Seed test leads driven through live tracking endpoints",
    );

    res.json({
      success: failed === 0,
      passed,
      failed,
      total_leads_after: totalAfter,
      base_url: baseUrl,
      results,
    });
  },
);

export default router;
