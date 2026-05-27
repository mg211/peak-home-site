/**
 * Admin Seed Routes
 * ==================
 *
 * POST /api/admin/seed-test-leads  → inserts 5 form-fill + 5 phone-click
 * test leads tagged is_test=true so the team can verify the pipeline
 * without filling out forms.
 *
 * Inserts run in-process (repo + Notion forwarder) so the dashboard
 * button doesn't depend on the server being able to reach itself over
 * HTTP. The CLI script `seed-test-leads.ts` exercises the real network
 * path instead.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";
import { requireAdmin } from "../middleware/require-admin";
import { insertLead, getLeadCount } from "../database/leads-repo";
import { sendLeadToNotion } from "../services/notion";
import { forwardLeadEvent } from "../services/event-forwarder";
import { normalizeSource } from "../lib/normalize-source";
import { normalizePhone } from "../lib/normalize-phone";
import { insertLeadSchema } from "@workspace/db";
import {
  SEED_FORM_PAYLOADS,
  SEED_PHONE_PAYLOADS,
} from "../scripts/seed-test-leads";

const router: IRouter = Router();

interface SeedReport {
  kind: "form" | "phone";
  index: number;
  ok: boolean;
  lead_id?: number;
  error?: string;
}

router.post(
  "/admin/seed-test-leads",
  requireAdmin,
  async (_req: Request, res: Response) => {
    const results: SeedReport[] = [];

    for (let i = 0; i < SEED_FORM_PAYLOADS.length; i++) {
      const p = SEED_FORM_PAYLOADS[i]!;
      const candidate = {
        name: `${p.form_data.firstName} ${p.form_data.lastName}`.trim(),
        phone: normalizePhone(p.form_data.phone),
        email: p.form_data.email ?? null,
        service: p.form_data.serviceType ?? null,
        message: p.form_data.message ?? null,
        page_url: p.page,
        utm_source: p.attribution.utm_source,
        utm_medium: p.attribution.utm_medium,
        utm_campaign: p.attribution.utm_campaign,
        gclid: null,
        fbclid: null,
        lead_type: "form_submit",
        landing_page: p.attribution.landing_page,
        device_type: "desktop",
        normalized_source: normalizeSource(
          p.attribution.utm_source,
          p.attribution.utm_medium,
          null,
          null,
        ),
        raw_payload: p as unknown as Record<string, unknown>,
        visitor_id: null,
        session_id: null,
        is_test: true,
      };
      const parsed = insertLeadSchema.safeParse(candidate);
      if (!parsed.success) {
        results.push({
          kind: "form",
          index: i,
          ok: false,
          error: "validation failed",
        });
        continue;
      }
      try {
        const lead = await insertLead(parsed.data);
        void forwardLeadEvent(lead, "form_submit");
        void sendLeadToNotion(lead);
        results.push({ kind: "form", index: i, ok: true, lead_id: lead.id });
      } catch (err) {
        results.push({
          kind: "form",
          index: i,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    for (let i = 0; i < SEED_PHONE_PAYLOADS.length; i++) {
      const p = SEED_PHONE_PAYLOADS[i]!;
      const leadType = /emergency/i.test(p.source) ? "emergency_click" : "phone_click";
      const candidate = {
        name: null,
        phone: normalizePhone(p.phone_number),
        email: null,
        service: leadType === "emergency_click" ? "emergency" : null,
        message: `Phone click from ${p.source} (seed)`,
        page_url: p.page,
        utm_source: p.attribution.utm_source,
        utm_medium: p.attribution.utm_medium,
        utm_campaign: p.attribution.utm_campaign,
        gclid: null,
        fbclid: null,
        lead_type: leadType,
        landing_page: p.attribution.landing_page,
        device_type: "mobile",
        normalized_source: normalizeSource(
          p.attribution.utm_source,
          p.attribution.utm_medium,
          null,
          null,
        ),
        raw_payload: p as unknown as Record<string, unknown>,
        visitor_id: null,
        session_id: null,
        is_test: true,
      };
      const parsed = insertLeadSchema.safeParse(candidate);
      if (!parsed.success) {
        results.push({
          kind: "phone",
          index: i,
          ok: false,
          error: "validation failed",
        });
        continue;
      }
      try {
        const lead = await insertLead(parsed.data);
        void forwardLeadEvent(lead, leadType);
        void sendLeadToNotion(lead);
        results.push({ kind: "phone", index: i, ok: true, lead_id: lead.id });
      } catch (err) {
        results.push({
          kind: "phone",
          index: i,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const passed = results.filter((r) => r.ok).length;
    const failed = results.length - passed;
    const totalAfter = await getLeadCount();

    logger.info(
      { passed, failed, total_leads_after: totalAfter },
      "Seed test leads inserted",
    );

    res.json({
      success: failed === 0,
      passed,
      failed,
      total_leads_after: totalAfter,
      results,
    });
  },
);

export default router;
