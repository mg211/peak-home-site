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

import { createHash } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";
import {
  saveEvent,
  getAllEvents,
  getEventsByType,
  getAttributionSummary,
  type StoredEvent,
} from "../tracking/attribution-store";
import { insertLead } from "../database/leads-repo";
import { upsertSession } from "../database/sessions-repo";
import { sendLeadToNotion } from "../services/notion";
import { forwardLeadEvent, type LeadEventType } from "../services/event-forwarder";
import { normalizeSource } from "../lib/normalize-source";
import { normalizePhone } from "../lib/normalize-phone";
import { insertLeadSchema } from "@workspace/db";
import { requireAdmin } from "../middleware/require-admin";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// URL namespace (RFC 4122 §4.3) used as the UUID v5 namespace for legacy IDs.
const LEGACY_NS_BYTES = Buffer.from("6ba7b81109dad11d180b400c04fd430c8", "hex");

/**
 * Converts a legacy session string (e.g. "1748303184123-ab3c4d5") to a
 * deterministic UUID v5 so that identical legacy IDs always map to the
 * same UUID, preserving the `onConflictDoNothing(session_id)` idempotency
 * guarantee of the legacy `/api/track-session` route.
 */
function legacyIdToUUIDv5(id: string): string {
  const hash = createHash("sha1")
    .update(Buffer.concat([LEGACY_NS_BYTES, Buffer.from(id, "utf8")]))
    .digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const h = hash.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

/**
 * Returns the value unchanged if it is already a valid UUID. Otherwise maps
 * it deterministically to a UUID v5 (non-null input) or generates a fresh
 * random UUID (null / undefined). This ensures the uuid-typed DB columns
 * never receive an invalid value while preserving idempotency for callers
 * that always pass the same legacy ID string.
 */
function toUUID(value: string | undefined | null): string {
  if (!value) return crypto.randomUUID();
  if (UUID_RE.test(value)) return value;
  return legacyIdToUUIDv5(value);
}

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
 *   3. Normalizes phone and source attribution
 *   4. Persists to the database with normalized_source + raw_payload
 *   5. Forwards to all configured platforms via the event forwarder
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

  // ── Normalize the incoming form payload into a `leads` row ───────────────
  // Forms across the site use slightly different field names; collapse them
  // here so the table stays consistent.
  const name =
    [formData.firstName, formData.lastName].filter(Boolean).join(" ").trim() ||
    formData.name ||
    null;

  const rawVisitorId = attribution?.visitor_id ?? (payload.visitor_id as string | undefined);
  const rawSessionId = attribution?.session_id ?? (payload.session_id as string | undefined);

  const normalizedPhone = normalizePhone(formData.phone || null);
  const normalizedSrc = normalizeSource(
    attribution?.utm_source ?? null,
    attribution?.utm_medium ?? null,
    attribution?.gclid ?? null,
    attribution?.fbclid ?? null,
  );

  const candidate = {
    name: name || null,
    phone: normalizedPhone,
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
    normalized_source: normalizedSrc,
    raw_payload: payload as Record<string, unknown>,
    visitor_id: rawVisitorId ? toUUID(rawVisitorId) : null,
    session_id: rawSessionId ? toUUID(rawSessionId) : null,
    is_test: payload.is_test === true,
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

    // Fire-and-forget: forward to all platforms and Notion
    void forwardLeadEvent(lead, "form_submit");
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

  // Persist phone click as a lead row so the /admin dashboard can count it.
  // Emergency-tagged sources (anything containing "emergency") become a
  // distinct lead_type so we can break them out separately.
  const attribution = payload.attribution as Record<string, string> | null;
  const leadType: LeadEventType = /emergency/i.test(source) ? "emergency_click" : "phone_click";
  const rawVisitorIdPhone = attribution?.visitor_id ?? (payload.visitor_id as string | undefined);
  const rawSessionIdPhone = attribution?.session_id ?? (payload.session_id as string | undefined);

  const normalizedPhone = normalizePhone((payload.phone_number as string) ?? null);
  const normalizedSrc = normalizeSource(
    attribution?.utm_source ?? null,
    attribution?.utm_medium ?? null,
    attribution?.gclid ?? null,
    attribution?.fbclid ?? null,
  );

  const candidate = {
    name: null,
    phone: normalizedPhone,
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
    normalized_source: normalizedSrc,
    raw_payload: payload as Record<string, unknown>,
    visitor_id: rawVisitorIdPhone ? toUUID(rawVisitorIdPhone) : null,
    session_id: rawSessionIdPhone ? toUUID(rawSessionIdPhone) : null,
    is_test: payload.is_test === true,
  };

  const parsed = insertLeadSchema.safeParse(candidate);
  if (parsed.success) {
    try {
      const lead = await insertLead(parsed.data);
      logger.info(
        { lead_id: lead.id, lead_type: leadType },
        "Phone click persisted as lead"
      );
      void forwardLeadEvent(lead, leadType);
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
  const rawId = (payload.session_id as string) || "";
  if (!rawId) {
    res.status(400).json({ error: "session_id required" });
    return;
  }
  // Legacy frontend sends `Date.now()-random` style IDs; coerce to UUID so the
  // DB column (uuid type) never receives an invalid value.
  const sessionId = toUUID(rawId);
  const userAgent =
    (payload.user_agent as string) || req.get("user-agent") || null;
  const normalizedSrc = normalizeSource(
    (payload.utm_source as string) || null,
    (payload.utm_medium as string) || null,
    (payload.gclid as string) || null,
    (payload.fbclid as string) || null,
  );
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
      normalized_source: normalizedSrc,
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
// POST /api/tracking/session  (canonical endpoint — frontend will call this)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Canonical session endpoint. Accepts an attribution payload, generates a
 * session_id UUID if one is not provided, saves the row, and returns
 * { success: true, session_id } to the caller.
 *
 * Idempotent on session_id — duplicate POSTs are no-ops (onConflictDoNothing).
 *
 * Expected body:
 * {
 *   session_id?:   string (UUID),
 *   visitor_id?:   string (UUID),
 *   landing_page?: string,
 *   referrer?:     string,
 *   utm_source?:   string,
 *   utm_medium?:   string,
 *   utm_campaign?: string,
 *   gclid?:        string,
 *   fbclid?:       string,
 *   browser?:      string,
 *   device_type?:  string,
 * }
 */
router.post("/tracking/session", async (req: Request, res: Response) => {
  const payload = req.body as Record<string, unknown>;

  // Validate that provided values are proper UUIDs; generate fresh ones if not.
  const sessionId = toUUID(payload.session_id as string | undefined);
  const visitorId = toUUID(payload.visitor_id as string | undefined);

  const userAgent =
    (payload.user_agent as string) || req.get("user-agent") || null;

  const ipAddress =
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.socket.remoteAddress ||
    null;

  const normalizedSrc = normalizeSource(
    (payload.utm_source as string) || null,
    (payload.utm_medium as string) || null,
    (payload.gclid as string) || null,
    (payload.fbclid as string) || null,
  );

  try {
    const row = await upsertSession({
      session_id: sessionId,
      visitor_id: visitorId,
      landing_page: (payload.landing_page as string) || null,
      referrer: (payload.referrer as string) || null,
      utm_source: (payload.utm_source as string) || null,
      utm_medium: (payload.utm_medium as string) || null,
      utm_campaign: (payload.utm_campaign as string) || null,
      gclid: (payload.gclid as string) || null,
      fbclid: (payload.fbclid as string) || null,
      normalized_source: normalizedSrc,
      user_agent: userAgent,
      device_type:
        (payload.device_type as string) ||
        deviceTypeFromUserAgent(userAgent),
      browser: (payload.browser as string) || null,
      ip_address: ipAddress,
    });

    if (row) {
      logger.info({ session_id: sessionId, visitor_id: visitorId }, "Session created");
    }

    res.json({ success: true, session_id: sessionId });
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
