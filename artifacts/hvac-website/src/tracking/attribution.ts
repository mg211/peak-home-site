/**
 * Attribution Tracking Module
 * ===========================
 *
 * WHAT IS ATTRIBUTION?
 * Attribution is the process of identifying which marketing channel, campaign,
 * or ad brought a visitor to your website. This is critical for contractors
 * because ad spend can be $50–$200+ per lead. Without attribution, you can't
 * tell Google Ads from organic search from a Facebook campaign.
 *
 * HOW UTM PARAMETERS WORK:
 * When you run an ad or share a link, you append UTM parameters to the URL:
 *   https://rapidresponseatl.com/?utm_source=google&utm_medium=cpc&utm_campaign=ac-repair-summer
 *
 * The five standard UTM parameters are:
 *   - utm_source   → Where the traffic came from (google, facebook, email)
 *   - utm_medium   → The marketing channel (cpc, organic, social, email)
 *   - utm_campaign → The specific campaign name (ac-repair-summer, panel-upgrade)
 *   - utm_content  → Which ad variation (banner-blue, text-ad-1)
 *   - utm_term     → The paid search keyword that triggered the ad
 *
 * PAID SEARCH CLICK IDs (gclid / fbclid):
 *   - gclid  → Google Click Identifier (auto-appended by Google Ads)
 *   - fbclid → Facebook Click Identifier (auto-appended by Meta Ads)
 * These IDs link ad clicks to conversions in the ad platforms.
 *
 * WHY STORE ATTRIBUTION IN SESSION STORAGE?
 * A visitor may land on the homepage, browse to /hvac, then fill a form.
 * sessionStorage persists across page navigations within the same tab,
 * so you can attach the original landing-page attribution to every subsequent
 * event — including form submissions. This is called "first-touch attribution."
 *
 * SERVER-SIDE ATTRIBUTION:
 * Frontend attribution can be blocked by ad blockers or browser privacy settings.
 * This module also sends attribution to our Express backend, which stores it
 * server-side and can forward it to GA4 via the Measurement Protocol —
 * bypassing ad blockers entirely.
 */

const STORAGE_KEY = "rrhe_attribution";

/**
 * All the attribution identifiers we capture on arrival.
 */
export interface AttributionData {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  gclid: string | null;      // Google Ads click ID
  fbclid: string | null;     // Meta/Facebook Ads click ID
  landing_page: string;      // The first URL the visitor landed on
  referrer: string | null;   // The referring website (if any)
  timestamp: string;         // ISO 8601 timestamp of first visit
  session_id: string;        // Random ID to group events in one session
}

/**
 * Generate a simple random session ID.
 * In production you'd use a UUID library, but this is sufficient for demo.
 */
function generateSessionId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Read UTM params and click IDs from the current URL's query string.
 * Captures on first visit, then reads from sessionStorage on subsequent pages.
 */
export function captureAttribution(): AttributionData {
  // Check if we already captured attribution this session
  const stored = sessionStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored) as AttributionData;
    } catch {
      // Corrupt data — fall through and re-capture
    }
  }

  const params = new URLSearchParams(window.location.search);

  const data: AttributionData = {
    utm_source:   params.get("utm_source"),
    utm_medium:   params.get("utm_medium"),
    utm_campaign: params.get("utm_campaign"),
    utm_content:  params.get("utm_content"),
    utm_term:     params.get("utm_term"),
    gclid:        params.get("gclid"),
    fbclid:       params.get("fbclid"),
    landing_page: window.location.pathname + window.location.search,
    referrer:     document.referrer || null,
    timestamp:    new Date().toISOString(),
    session_id:   generateSessionId(),
  };

  // Persist to sessionStorage so it survives page navigations within the tab
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));

  if (import.meta.env.DEV) {
    console.groupCollapsed("[Attribution] Captured session attribution");
    console.table(data);
    console.groupEnd();
  }

  return data;
}

/**
 * Retrieve the stored attribution data for the current session.
 * Call this when building event payloads to include attribution context.
 * Returns null if captureAttribution() has not been called yet.
 */
export function getAttribution(): AttributionData | null {
  const stored = sessionStorage.getItem(STORAGE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored) as AttributionData;
  } catch {
    return null;
  }
}

/**
 * Check whether this session came from a paid search channel.
 * Useful for showing/hiding "Did you come from Google Ads?" messaging.
 */
export function isFromPaidSearch(): boolean {
  const attr = getAttribution();
  return !!(attr?.gclid || attr?.utm_medium === "cpc" || attr?.utm_medium === "paid");
}
