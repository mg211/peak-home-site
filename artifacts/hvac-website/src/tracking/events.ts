/**
 * Event Tracking Module
 * =====================
 *
 * WHAT IS EVENT TRACKING?
 * Event tracking records specific user actions on your website and sends
 * them to analytics platforms (GA4, Meta Pixel) and your own backend.
 * For a contractor site, the most valuable events are:
 *   - Phone clicks  → immediate leads (highest intent)
 *   - Form submits  → scheduled leads
 *   - Emergency clicks → highest urgency, possibly highest LTV
 *   - Financing clicks → signals budget constraint, longer sales cycle
 *
 * DUAL TRACKING (CLIENT-SIDE + SERVER-SIDE):
 * Each function here does TWO things:
 *   1. Push to GTM dataLayer → GA4 sees it via GTM tags (client-side)
 *   2. POST to /api/track-* → our Express backend logs it server-side
 *
 * WHY BOTH?
 * Client-side tracking (via GTM/GA4 script) can be blocked by:
 *   - Ad blockers (uBlock Origin, Privacy Badger)
 *   - iOS Intelligent Tracking Prevention
 *   - Browser cookie restrictions
 *
 * Server-side tracking bypasses ad blockers because it's a normal HTTPS
 * request from your site to your own backend — not a third-party tracking
 * pixel. The backend then forwards the event to GA4 via the Measurement
 * Protocol (a server-to-server API).
 *
 * In a production agency setup, you'd use GTM Server-Side Tagging (sGTM)
 * for this. Here we implement it directly for learning purposes.
 *
 * GA4 STANDARD EVENTS:
 * Google defines standard event names for common actions. Using them enables
 * automatic reporting in GA4 without custom configuration:
 *   - "generate_lead"  → form submission / lead capture
 *   - "phone_click"    → click to call (custom, but widely used)
 *
 * META PIXEL / CONVERSION API:
 * The same events you track for GA4 should also be sent to Meta's Conversion
 * API (CAPI) server-side for Facebook/Instagram ad attribution. The backend
 * /track-lead endpoint is the right place to add CAPI forwarding.
 */

import { pushToDataLayer } from "./gtm";
import { captureAttribution, type AttributionData } from "./attribution";
import { TEL_PHONE } from "@/lib/phone";

/**
 * The base URL for all server-side tracking API calls.
 * Uses a relative path so it works on any domain (dev, staging, production).
 *
 * IMPORTANT: The API server is mounted at /api by the reverse proxy.
 * See artifact.toml: api-server paths = ["/api"]
 */
const API_BASE = "/api";

/**
 * Send an event to the backend Express server for server-side storage
 * and GA4 Measurement Protocol forwarding.
 *
 * Uses `fetch` with `keepalive: true` so the request completes even if the
 * user navigates away immediately after clicking (e.g., a phone link).
 */
async function forwardToServer(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<void> {
  // captureAttribution() is used instead of getAttribution() so that
  // visitor_id and session_id are always present — even if sessionStorage was
  // cleared, storage was blocked, or attribution was stored before those fields
  // were introduced. captureAttribution() generates fresh IDs when needed and
  // backfills any old attribution blob that is missing them.
  const attribution = captureAttribution();

  const body = {
    ...payload,
    attribution,                                // Attach full attribution context
    // Also surface visitor_id / session_id at the top level of the body so the
    // server's fallback path (payload.visitor_id / payload.session_id) can find
    // them even when the attribution object is stripped or not parsed.
    visitor_id: attribution.visitor_id,
    session_id: attribution.session_id,
    page: window.location.pathname,             // Current page at time of event
    timestamp: new Date().toISOString(),
    user_agent: navigator.userAgent,
  };

  try {
    await fetch(`${API_BASE}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true, // Survives page navigations / tab closes
    });
  } catch (err) {
    // Never let tracking errors break the user experience.
    // Log in dev, silently ignore in production.
    if (import.meta.env.DEV) {
      console.warn(`[Tracking] Failed to forward to ${endpoint}:`, err);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PHONE CLICK
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Track a click on any phone number / call CTA.
 *
 * GTM event: "phone_click"
 * Backend:   POST /api/track-phone
 *
 * In GA4, configure a Goal on this event to count as a conversion.
 * In Google Ads, import this Goal as a conversion action so phone clicks
 * count toward your campaign's cost-per-conversion metrics.
 *
 * @param source - A label identifying which button was clicked.
 *                 Examples: "hero_cta", "header_button", "mobile_sticky", "emergency_page"
 */
export function trackPhoneClick(source: string = "unknown"): void {
  // 1. Push to GTM dataLayer → GA4 fires via GTM tag
  pushToDataLayer({
    event: "phone_click",
    event_category: "contact",
    event_label: source,
    phone_number: TEL_PHONE,
  });

  // 2. Forward to backend for server-side logging + GA4 MP
  void forwardToServer("/track-phone", {
    event_name: "phone_click",
    source,
    phone_number: TEL_PHONE,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// LEAD GENERATE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Estimated lead value for a contractor.
 * In production this would vary by service type
 * (AC replacement ~$4,000 vs. outlet repair ~$200).
 */
const ESTIMATED_LEAD_VALUE = 150;

/**
 * POST lead form data to the backend for server-side storage and
 * GA4 Measurement Protocol forwarding — WITHOUT pushing a client-side
 * "generate_lead" event to the GTM dataLayer.
 *
 * USE THIS for forms that redirect to /thank-you immediately after submit.
 * The /thank-you page is the authoritative "generate_lead" destination trigger
 * for GA4 and Google Ads — firing generate_lead here too would double-count.
 *
 * ─── CONVERSION COUNTING STRATEGY ──────────────────────────────────────────
 * One lead = one generate_lead event. We use destination-based tracking:
 *   1. Form submits → fires "form_submit" (for form funnel analytics only)
 *   2. User lands on /thank-you → fires "generate_lead" (the conversion)
 *
 * GTM trigger for "generate_lead": Page View → Page Path CONTAINS "/thank-you"
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * @param formData - The submitted form fields including attribution data
 */
export function postLeadToServer(
  formData: Record<string, string>
): void {
  void forwardToServer("/track-lead", {
    event_name: "generate_lead",
    form_data: formData,
    value: ESTIMATED_LEAD_VALUE,
    currency: "USD",
  });
}

/**
 * Track a qualified lead from a quick form (HVAC/Electrical page) that does NOT
 * redirect to /thank-you. Fires both the GTM dataLayer event AND the server POST.
 *
 * GTM event: "generate_lead"  (GA4 recommended event name)
 * Backend:   POST /api/track-lead
 *
 * For the main contact form (which redirects to /thank-you), use postLeadToServer
 * instead to avoid double-counting the generate_lead conversion.
 *
 * @param formData - The submitted form fields (name, phone, service type, etc.)
 */
export function trackLeadGenerate(
  formData: Record<string, string>
): void {
  pushToDataLayer({
    event: "generate_lead",
    event_category: "lead",
    value: ESTIMATED_LEAD_VALUE,
    currency: "USD",
    service_type: formData.serviceType ?? "unknown",
    form_location: formData.form_location ?? "unknown",
  });

  void forwardToServer("/track-lead", {
    event_name: "generate_lead",
    form_data: formData,
    value: ESTIMATED_LEAD_VALUE,
    currency: "USD",
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// EMERGENCY CLICK
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Track clicks on emergency CTAs (calls, emergency page links).
 *
 * GTM event: "emergency_click"
 * Backend:   POST /api/track-event
 *
 * Emergency clicks are high-intent signals — visitors in an emergency rarely
 * comparison-shop. Track these separately to measure emergency campaign ROI.
 */
export function trackEmergencyClick(source: string = "unknown"): void {
  pushToDataLayer({
    event: "emergency_click",
    event_category: "emergency",
    event_label: source,
  });

  void forwardToServer("/track-event", {
    event_name: "emergency_click",
    source,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// FINANCING CLICK
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Track clicks on financing CTAs.
 *
 * GTM event: "financing_click"
 * Backend:   POST /api/track-event
 *
 * Visitors who engage with financing have high purchase intent but may need
 * a longer nurture sequence. Use this event to build a remarketing audience
 * in GA4 / Meta Ads for financing-specific follow-up ads.
 */
export function trackFinancingClick(source: string = "unknown"): void {
  pushToDataLayer({
    event: "financing_click",
    event_category: "financing",
    event_label: source,
  });

  void forwardToServer("/track-event", {
    event_name: "financing_click",
    source,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// FORM SUBMIT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Track a form submission event (fires on submit, before lead qualification).
 *
 * GTM event: "form_submit"
 * Backend:   POST /api/track-event
 *
 * Fire this in addition to `trackLeadGenerate` so you can measure form
 * completion rate vs. lead quality (some forms get submitted with fake data).
 *
 * @param formName - Which form was submitted. Examples: "contact_full", "hvac_quick", "electrical_quick"
 */
export function trackFormSubmit(formName: string): void {
  pushToDataLayer({
    event: "form_submit",
    event_category: "form",
    event_label: formName,
    form_name: formName,
  });

  void forwardToServer("/track-event", {
    event_name: "form_submit",
    form_name: formName,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// PAGE VIEW (bonus)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Track a virtual page view for SPA navigation.
 *
 * GTM event: "page_view" (overrides GA4's automatic page_view in SPAs)
 *
 * Single-Page Applications (React, Vue) don't trigger a real browser navigation,
 * so GA4's default page_view tracking misses SPA route changes. Fire this
 * on every route change to get accurate page-level data.
 *
 * @param path - The new route path, e.g. "/hvac"
 * @param title - The document title for this route
 */
export function trackPageView(path: string, title: string): void {
  pushToDataLayer({
    event: "page_view",
    page_path: path,
    page_title: title,
  });
}

/** Re-export for convenience */
export type { AttributionData };
