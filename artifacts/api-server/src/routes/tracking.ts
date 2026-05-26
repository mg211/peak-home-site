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
router.post("/track-lead", (req: Request, res: Response) => {
  const payload = req.body as Record<string, unknown>;

  logger.info(
    {
      event: "generate_lead",
      page: payload.page,
      attribution: payload.attribution,
      service_type: (payload.form_data as Record<string, string>)?.serviceType,
    },
    "Lead received"
  );

  // Store the event in memory
  const stored: StoredEvent = saveEvent("generate_lead", payload);

  // Forward to GA4 Measurement Protocol (async, non-blocking)
  const attribution = payload.attribution as Record<string, string> | null;
  void forwardLeadToGA4({
    sessionId: attribution?.session_id ?? "unknown",
    value: payload.value as number,
    currency: payload.currency as string,
    serviceType: (payload.form_data as Record<string, string>)?.serviceType,
  });

  res.json({
    success: true,
    event_id: stored.id,
    message: "Lead tracked successfully",
  });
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
router.post("/track-phone", (req: Request, res: Response) => {
  const payload = req.body as Record<string, unknown>;

  logger.info(
    {
      event: "phone_click",
      source: payload.source,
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
    source: payload.source as string,
  });

  res.json({
    success: true,
    event_id: stored.id,
    message: "Phone click tracked",
  });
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
router.get("/attribution-data", (req: Request, res: Response) => {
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
