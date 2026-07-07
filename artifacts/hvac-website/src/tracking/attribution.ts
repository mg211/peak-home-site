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
 *   https://www.peakhomeservices.com/?utm_source=google&utm_medium=cpc&utm_campaign=ac-repair-summer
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
 * WHY STORE IN BOTH sessionStorage AND localStorage?
 *
 * sessionStorage:
 *   - Scoped to a single browser tab
 *   - Cleared when the tab is closed
 *   - Used as primary storage for the current tab's attribution
 *
 * localStorage:
 *   - Persists across tabs, windows, and browser restarts
 *   - Used as a fallback — if a visitor opens a new tab and fills out the form
 *     there, their attribution (UTM params from the original tab) is preserved
 *   - Also allows the /thank-you page (opened in a new tab) to read attribution
 *
 * This dual-storage approach ensures UTM params and gclid values survive
 * the full lead flow even when visitors navigate between tabs.
 *
 * VISITOR IDENTITY:
 * `visitor_id` is a UUID v4 stored in localStorage that never changes for a
 * given browser. It lets you correlate a visitor who calls today with a form
 * they submitted last week — even across multiple sessions.
 *
 * HIDDEN FORM FIELDS:
 * Attribution values are also injected into lead forms as hidden fields
 * so they're included in the POST /track-lead payload. This is important for
 * server-side attribution — even if JavaScript fails, the form data carries
 * the attribution context.
 */

const SESSION_KEY = "rrhe_attribution";
const LOCAL_KEY = "rrhe_attribution_persist";
const VISITOR_KEY = "rrhe_visitor_id";
const SESSION_ID_KEY = "rrhe_session_id";

/**
 * All the attribution identifiers we capture on arrival.
 * These match standard UTM parameters used by Google Ads and Meta Ads.
 */
export interface AttributionData {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  gclid: string | null;      // Google Ads click ID — links clicks to conversions
  fbclid: string | null;     // Meta/Facebook Ads click ID
  landing_page: string;      // The first URL the visitor landed on
  referrer: string | null;   // The referring website (if any)
  timestamp: string;         // ISO 8601 timestamp of first visit
  session_id: string;        // Random ID to group events in one session
  visitor_id: string;        // Persistent UUID for this browser (survives across sessions)
  device_type: "mobile" | "tablet" | "desktop"; // Client-side device classification
}

/**
 * Generate a simple random session ID.
 * Uses crypto.randomUUID() when available (all modern browsers), falls back
 * to a timestamp+random string for older environments.
 */
function generateSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Get or create a persistent visitor ID stored in localStorage.
 * This UUID never changes for a given browser — it links sessions across visits.
 */
function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing) return existing;
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    // localStorage may be blocked (private mode, iframe restrictions).
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }
}

/**
 * Classify the visitor's device type from the User-Agent string.
 * Runs client-side so it can be sent with the session payload before the
 * server receives it.
 */
function detectDeviceType(): "mobile" | "tablet" | "desktop" {
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/.test(ua))
    return "mobile";
  return "desktop";
}

/**
 * Capture UTM params, gclid, fbclid from the current URL on first visit.
 *
 * Stores in both sessionStorage (tab-scoped) and localStorage (persistent).
 * On subsequent pages within the same session, returns the cached data.
 *
 * ─── GTM NOTE ─────────────────────────────────────────────────────────────
 * This function runs on every page load via TrackingInit in App.tsx.
 * GTM can also read these values via Data Layer Variable or Custom JavaScript
 * Variable that reads from sessionStorage/localStorage.
 * ──────────────────────────────────────────────────────────────────────────
 */
export function captureAttribution(): AttributionData {
  // visitor_id is always read/created first — it's independent of session
  const visitor_id = getOrCreateVisitorId();
  const device_type = detectDeviceType();

  // 1. Try sessionStorage first (current tab)
  const sessionStored = sessionStorage.getItem(SESSION_KEY);
  if (sessionStored) {
    try {
      const cached = JSON.parse(sessionStored) as AttributionData;
      // Backfill visitor_id / device_type for data captured before this task ran
      if (!cached.visitor_id || !cached.device_type) {
        const enriched: AttributionData = { ...cached, visitor_id, device_type };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(enriched));
        return enriched;
      }
      return cached;
    } catch {
      // Corrupt data — fall through
    }
  }

  // 2. Try localStorage as fallback (persists across tabs)
  const localStored = localStorage.getItem(LOCAL_KEY);
  if (localStored) {
    try {
      const existing = JSON.parse(localStored) as AttributionData;
      const enriched: AttributionData = { ...existing, visitor_id, device_type };
      // Re-hydrate sessionStorage from localStorage for this tab
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(enriched));
      return enriched;
    } catch {
      // Corrupt data — fall through and re-capture
    }
  }

  // 3. Fresh capture from URL parameters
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
    visitor_id,
    device_type,
  };

  const serialized = JSON.stringify(data);

  // Store in sessionStorage (tab-scoped)
  sessionStorage.setItem(SESSION_KEY, serialized);

  // Store in localStorage (persists across tabs and sessions)
  // This ensures attribution survives to a /thank-you page opened in new tab
  localStorage.setItem(LOCAL_KEY, serialized);

  // Also persist session_id separately so it can be read back after a
  // server-confirmed response updates it (see session-tracking.ts).
  try {
    localStorage.setItem(SESSION_ID_KEY, data.session_id);
  } catch {
    // best-effort
  }

  if (import.meta.env.DEV) {
    console.groupCollapsed("[Attribution] Captured session attribution");
    console.table(data);
    console.groupEnd();
  }

  return data;
}

/**
 * Retrieve the stored attribution data for the current session.
 * Checks sessionStorage first, then localStorage as fallback.
 * Returns null if captureAttribution() has not been called yet.
 */
export function getAttribution(): AttributionData | null {
  const sources = [
    () => sessionStorage.getItem(SESSION_KEY),
    () => localStorage.getItem(LOCAL_KEY),
  ];

  for (const getStored of sources) {
    const stored = getStored();
    if (stored) {
      try {
        return JSON.parse(stored) as AttributionData;
      } catch {
        continue;
      }
    }
  }

  return null;
}

/**
 * Persist a server-confirmed session_id to localStorage so it can be read
 * by subsequent sessions or tabs (e.g. /thank-you page).
 * Called by session-tracking.ts after a successful POST /api/tracking/session.
 */
export function persistSessionId(sessionId: string): void {
  try {
    localStorage.setItem(SESSION_ID_KEY, sessionId);
    // Also update the session_id in the stored attribution blobs so that
    // subsequent calls to getAttributionForForm() send the server-confirmed UUID.
    const update = (raw: string | null): void => {
      if (!raw) return;
      try {
        const obj = JSON.parse(raw) as AttributionData;
        obj.session_id = sessionId;
        return; // reference assignment won't help — handled in the callers below
      } catch { /* ignore */ }
    };
    const sessionRaw = sessionStorage.getItem(SESSION_KEY);
    const localRaw = localStorage.getItem(LOCAL_KEY);
    if (sessionRaw) {
      try {
        const obj = JSON.parse(sessionRaw) as AttributionData;
        obj.session_id = sessionId;
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(obj));
      } catch { /* ignore */ }
    }
    if (localRaw) {
      try {
        const obj = JSON.parse(localRaw) as AttributionData;
        obj.session_id = sessionId;
        localStorage.setItem(LOCAL_KEY, JSON.stringify(obj));
      } catch { /* ignore */ }
    }
    void update; // suppress unused warning
  } catch {
    // localStorage may be blocked
  }
}

/**
 * Build an object of attribution values suitable for:
 *   - Injecting as hidden form fields
 *   - Adding to a POST /track-lead payload
 *   - Logging to a CRM or analytics platform
 *
 * Returns an empty object if no attribution has been captured.
 *
 * USAGE IN FORMS:
 * Call this before form submission and spread the result into your payload.
 * The server-side /track-lead endpoint will read these from `req.body`.
 */
export function getAttributionForForm(): Record<string, string> {
  const attr = getAttribution();
  if (!attr) return {};

  const result: Record<string, string> = {};

  // Only include non-null values — avoids sending "null" as a string
  const fields: (keyof AttributionData)[] = [
    "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
    "gclid", "fbclid", "landing_page", "referrer", "session_id", "timestamp",
    "visitor_id", "device_type",
  ];

  for (const key of fields) {
    const value = attr[key];
    if (value !== null && value !== undefined) {
      result[key] = String(value);
    }
  }

  return result;
}

/**
 * Check whether this session came from a paid search channel.
 */
export function isFromPaidSearch(): boolean {
  const attr = getAttribution();
  return !!(attr?.gclid || attr?.utm_medium === "cpc" || attr?.utm_medium === "paid");
}
