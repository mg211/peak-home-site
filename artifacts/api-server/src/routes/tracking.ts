/**
 * Server-Side Tracking Routes
 * ============================
 *
 * WHAT IS SERVER-SIDE TRACKING?
 * Server-side tracking means capturing analytics events on your web server
 * rather than (or in addition to) the user's browser. This module creates
 * three Express routes that receive tracking events from the frontend:
 *
 *   POST /api/track-lead    → A visitor submitted a lead form
 *   POST /api/track-phone   → A visitor clicked a phone number
 *   POST /api/track-event   → Any other tracked event (generic)
 *   GET  /api/attribution-data → Debug endpoint: view all stored events
 *
 * WHY SERVER-SIDE?
 * 1. Ad blockers block client-side GA4/GTM scripts for 25-40% of users.
 *    Server-side requests look like normal API calls — not tracking pixels.
 * 2. The server can enrich events with data unavailable in the browser
 *    (server timestamp, IP-based geolocation, backend user records).
 * 3. You own the data. It's stored in your database, not just in Google.
 * 4. You can forward to multiple platforms simultaneously (GA4 + Meta CAPI
 *    + CRM + Slack notification) from a single server endpoint.
 *
 * ATTRIBUTION STORAGE:
 * Every event includes the visitor's attribution data (utm_source, gclid, etc.)
 * captured by the frontend's attribution.ts module on first page load.
 * We store this alongside the event so we can answer:
 *   "This phone call came from a Google Ads campaign targeting AC repair keywords."
 *
 * IN A REAL AGENCY SETUP:
 * These routes would additionally:
 *   - Insert into a PostgreSQL events table for long-term storage
 *   - Forward to GA4 via Measurement Protocol (see ga4-measurement-protocol.ts)
 *   - Forward to Meta Conversions API for Facebook/Instagram attribution
 *   - Trigger a CRM workflow (create contact in HubSpot, notify team in Slack)
 *   - Queue a CallRail webhook response for call tracking enrichment
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";
import {
  saveEvent,
  getAllEvents,
  getEventsByType,
  getAttributionSummary,
  type StoredEvent,
} from "../tracking/attribution-store";
import {
  forwardLeadToGA4,
  forwardPhoneClickToGA4,
} from "../tracking/ga4-measurement-protocol";
import { insertLead } from "../database/leads-repo";
import { upsertSession } from "../database/sessions-repo";
import { sendLeadToNotion } from "../services/notion";
import { insertLeadSchema } from "@workspace/db";
import { requireAdmin } from "../middleware/require-admin";

/**
 * Crude user-agent → device type classifier. Avoids pulling in a dep like
 * ua-parser-js — we only need to bucket sessions for a dashboard chart.
 */
function deviceTypeFromUserAgent(ua: string | undefined | null): string {
  if (!ua) return "unknown";
  const s = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/.test(s)) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/.test(s))
    return "mobile";
  return "desktop";
}

const router: IRouter = Router();

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/track-lead
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Receives a lead form submission from the frontend.
 *
 * A "lead" in contractor marketing is a contact with enough information to
 * follow up (name + phone number, at minimum). This endpoint:
 *   1. Logs the lead with full attribution context
 *   2. Stores it in the in-memory event log
 *   3. Forwards a generate_lead event to GA4 Measurement Protocol
 *
 * In production, also:
 *   - Insert into your CRM (HubSpot, ServiceTitan, Jobber)
 *   - Send a Slack/SMS notification to the dispatcher
 *   - Forward to Meta Conversions API for Facebook attribution
 *
 * Expected body (from events.ts trackLeadGenerate):
 * {
 *   event_name: "generate_lead",
 *   form_data: { name, email, phone, serviceType, serviceNeeded, message },
 *   value: 150,
 *   currency: "USD",
 *   attribution: { utm_source, utm_medium, utm_campaign, gclid, fbclid, ... },
 *   page: "/contact",
 *   timestamp: "2024-01-15T14:30:00.000Z"
 * }
 */
router.post("/track-lead", async (req: Request, res: Response) => {
  const payload = req.body as Record<string, unknown>;
  const formData = (payload.form_data as Record<string, string> | undefined) ?? {};
  const attribution = (payload.attribution as Record<string, string> | null) ?? null;

  logger.info(
    {
      event: "generate_lead",
      page: payload.page,
      attribution,
      service_type: formData.serviceType,
    },
    "Lead received"
  );

  // Always keep the legacy in-memory event log (used by GA4 debug endpoint)
  const stored: StoredEvent = saveEvent("generate_lead", payload);

  // Forward to GA4 Measurement Protocol (async, non-blocking)
  void forwardLeadToGA4({
    sessionId: attribution?.session_id ?? "unknown",
    value: payload.value as number,
    currency: payload.currency as string,
    serviceType: formData.serviceType,
  });

  // ── Normalize the incoming form payload into a `leads` row ───────────────
  // Forms across the site use slightly different field names; collapse them
  // here so the table stays consistent.
  const name =
    [formData.firstName, formData.lastName].filter(Boolean).join(" ").trim() ||
    formData.name ||
    null;

  const candidate = {
    name: name || null,
    phone: formData.phone || null,
    email: formData.email || null,
    service: formData.serviceType || formData.service || null,
    message: formData.message || null,
    page_url: (payload.page as string) || null,
    utm_source: attribution?.utm_source ?? null,
    utm_medium: attribution?.utm_medium ?? null,
    utm_campaign: attribution?.utm_campaign ?? null,
    gclid: attribution?.gclid ?? null,
    fbclid: attribution?.fbclid ?? null,
    lead_type: "form_submit",
    landing_page: attribution?.landing_page ?? null,
    device_type: deviceTypeFromUserAgent(req.get("user-agent")),
  };

  const parsed = insertLeadSchema.safeParse(candidate);
  if (!parsed.success) {
    logger.warn(
      { issues: parsed.error.issues, candidate },
      "Lead payload failed validation — skipping DB insert"
    );
    res.status(400).json({
      success: false,
      event_id: stored.id,
      error: "Invalid lead payload",
    });
    return;
  }

  try {
    const lead = await insertLead(parsed.data);
    logger.info({ lead_id: lead.id }, "Lead persisted to database");

    // Fire-and-forget Notion forwarding so the HTTP response isn't blocked.
    void sendLeadToNotion(lead);

    res.json({
      success: true,
      event_id: stored.id,
      lead_id: lead.id,
      message: "Lead tracked and stored",
    });
  } catch (err) {
    logger.error({ err }, "Failed to persist lead to database");
    res.status(500).json({
      success: false,
      event_id: stored.id,
      error: "Failed to store lead",
    });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/track-phone
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Receives a phone click event from the frontend.
 *
 * Phone clicks are the highest-value micro-conversion on a contractor site.
 * Unlike form submissions, phone calls happen immediately and close faster.
 * Tracking phone clicks lets you:
 *   - Calculate cost-per-call from paid campaigns
 *   - Identify which pages drive the most calls
 *   - Build a remarketing audience of "phone clickers"
 *
 * In production: also integrate with CallRail webhooks so you know whether
 * the call was answered, how long it lasted, and whether it converted.
 *
 * Expected body (from events.ts trackPhoneClick):
 * {
 *   event_name: "phone_click",
 *   source: "hero_cta",        ← which button was clicked
 *   phone_number: "7705550199",
 *   attribution: { ... },
 *   page: "/",
 *   timestamp: "..."
 * }
 */
router.post("/track-phone", async (req: Request, res: Response) => {
  const payload = req.body as Record<string, unknown>;
  const source = (payload.source as string) ?? "unknown";

  logger.info(
    {
      event: "phone_click",
      source,
      page: payload.page,
      attribution: payload.attribution,
    },
    "Phone click received"
  );

  const stored: StoredEvent = saveEvent("phone_click", payload);

  // Forward phone clicks to GA4 server-side
  const attribution = payload.attribution as Record<string, string> | null;
  void forwardPhoneClickToGA4({
    sessionId: attribution?.session_id ?? "unknown",
    source,
  });

  // Persist phone click as a lead row so the /admin dashboard can count it.
  // Emergency-tagged sources (anything containing "emergency") become a
  // distinct lead_type so we can break them out separately.
  const leadType = /emergency/i.test(source) ? "emergency_click" : "phone_click";
  const candidate = {
    name: null,
    phone: (payload.phone_number as string) ?? null,
    email: null,
    service: leadType === "emergency_click" ? "emergency" : null,
    message: `Phone click from ${source}`,
    page_url: (payload.page as string) || null,
    utm_source: attribution?.utm_source ?? null,
    utm_medium: attribution?.utm_medium ?? null,
    utm_campaign: attribution?.utm_campaign ?? null,
    gclid: attribution?.gclid ?? null,
    fbclid: attribution?.fbclid ?? null,
    lead_type: leadType,
    landing_page: attribution?.landing_page ?? null,
    device_type: deviceTypeFromUserAgent(req.get("user-agent")),
  };
  const parsed = insertLeadSchema.safeParse(candidate);
  if (parsed.success) {
    try {
      const lead = await insertLead(parsed.data);
      logger.info(
        { lead_id: lead.id, lead_type: leadType },
        "Phone click persisted as lead"
      );
      void sendLeadToNotion(lead);
    } catch (err) {
      logger.error({ err }, "Failed to persist phone click as lead");
    }
  } else {
    logger.warn({ issues: parsed.error.issues }, "Phone click lead validation failed");
  }

  res.json({
    success: true,
    event_id: stored.id,
    message: "Phone click tracked",
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/track-session
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Records a visitor session in the `tracking_sessions` table. The frontend
 * fires this once per sessionStorage-keyed session id on first page load.
 * Idempotent on session_id — duplicate POSTs (e.g. React StrictMode double
 * mount, page refresh) are no-ops.
 */
router.post("/track-session", async (req: Request, res: Response) => {
  const payload = req.body as Record<string, unknown>;
  const sessionId = (payload.session_id as string) || "";
  if (!sessionId) {
    res.status(400).json({ error: "session_id required" });
    return;
  }
  const userAgent =
    (payload.user_agent as string) || req.get("user-agent") || null;
  try {
    const row = await upsertSession({
      session_id: sessionId,
      landing_page: (payload.landing_page as string) || null,
      referrer: (payload.referrer as string) || null,
      utm_source: (payload.utm_source as string) || null,
      utm_medium: (payload.utm_medium as string) || null,
      utm_campaign: (payload.utm_campaign as string) || null,
      gclid: (payload.gclid as string) || null,
      fbclid: (payload.fbclid as string) || null,
      user_agent: userAgent,
      device_type: deviceTypeFromUserAgent(userAgent),
    });
    if (row) {
      logger.info({ session_id: sessionId }, "Tracking session recorded");
    }
    res.json({ success: true, created: !!row });
  } catch (err) {
    logger.error({ err }, "Failed to record tracking session");
    res.status(500).json({ error: "Failed to record session" });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/track-event
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generic event endpoint — receives any named event with arbitrary payload.
 * Used for: emergency_click, financing_click, form_submit, page_view, etc.
 *
 * This is the "catch-all" tracking endpoint. In a mature analytics setup,
 * you'd route each event type to a dedicated handler (like /track-lead and
 * /track-phone), but for learning purposes a generic endpoint is useful.
 *
 * Expected body:
 * {
 *   event_name: "emergency_click",   ← required
 *   source: "emergency_banner",
 *   attribution: { ... },
 *   page: "/",
 *   timestamp: "..."
 * }
 */
router.post("/track-event", (req: Request, res: Response) => {
  const payload = req.body as Record<string, unknown>;
  const eventName = (payload.event_name as string) ?? "unknown";

  logger.info(
    {
      event: eventName,
      page: payload.page,
      attribution: payload.attribution,
    },
    `Event received: ${eventName}`
  );

  const stored: StoredEvent = saveEvent(eventName, payload);

  res.json({
    success: true,
    event_id: stored.id,
    event_name: eventName,
    message: `Event "${eventName}" tracked`,
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/attribution-data
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Debug endpoint: returns all stored tracking events as JSON.
 *
 * This is invaluable for learning and demos:
 *   - Visit this URL in the browser to see every event logged in real time
 *   - Filter by event type using ?type=phone_click or ?type=generate_lead
 *   - See the full attribution context attached to each event
 *
 * In production, this endpoint would be:
 *   - Secured behind authentication (admin only)
 *   - Replaced by a proper analytics dashboard or BigQuery query
 *   - Rate-limited to prevent data leakage
 *
 * Usage:
 *   GET /api/attribution-data           → all events
 *   GET /api/attribution-data?type=phone_click  → only phone clicks
 *   GET /api/attribution-data?summary=true      → grouped by utm_source
 */
router.get("/attribution-data", requireAdmin, (req: Request, res: Response) => {
  const typeFilter = req.query["type"] as string | undefined;
  const showSummary = req.query["summary"] === "true";

  if (showSummary) {
    res.json({
      description: "Event count grouped by utm_source (attribution summary)",
      summary: getAttributionSummary(),
      total_events: getAllEvents().length,
    });
    return;
  }

  const events = typeFilter
    ? getEventsByType(typeFilter)
    : getAllEvents();

  res.json({
    description: "All tracked events with attribution data",
    hint: "Try adding ?type=phone_click or ?summary=true to the URL",
    count: events.length,
    events,
  });
});

export default router;
