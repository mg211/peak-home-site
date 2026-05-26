/**
 * GA4 Measurement Protocol Helper
 * =================================
 *
 * WHAT IS THE MEASUREMENT PROTOCOL?
 * The GA4 Measurement Protocol is a server-to-server API that lets you send
 * events directly to Google Analytics from your backend — without any JavaScript
 * running in the user's browser.
 *
 * HOW IS THIS DIFFERENT FROM GTM / gtag.js?
 * ┌──────────────────┬────────────────────────────────────────────────────────┐
 * │ Method           │ How it works                                           │
 * ├──────────────────┼────────────────────────────────────────────────────────┤
 * │ gtag.js / GA4    │ JavaScript in the browser sends events to Google       │
 * │ (client-side)    │ ❌ Can be blocked by ad blockers, ITP, privacy browsers│
 * ├──────────────────┼────────────────────────────────────────────────────────┤
 * │ GTM Server-Side  │ GTM container hosted on your server proxies events     │
 * │ (sGTM)           │ ✅ Harder to block, but requires a sGTM deployment     │
 * ├──────────────────┼────────────────────────────────────────────────────────┤
 * │ Measurement      │ Your backend POSTs events to GA4's HTTPS endpoint     │
 * │ Protocol (MP)    │ ✅ Completely bypasses ad blockers                     │
 * └──────────────────┴────────────────────────────────────────────────────────┘
 *
 * WHEN TO USE MEASUREMENT PROTOCOL:
 * - Phone call conversions tracked server-side (e.g., via CallRail webhook)
 * - Lead form submissions that you want to deduplicate (client + server)
 * - Offline conversions (e.g., a lead that became a booked job 3 days later)
 * - Any event that happens on the server (payment processed, job dispatched)
 *
 * SETUP REQUIRED (not needed for demo — placeholders only):
 * 1. Go to GA4 → Admin → Data Streams → your stream → Measurement Protocol API secrets
 * 2. Create an API Secret → copy the value
 * 3. Set GA4_MEASUREMENT_ID env var to your stream's Measurement ID (G-XXXXXXXX)
 * 4. Set GA4_API_SECRET env var to the API secret value
 *
 * DEDUPLICATION:
 * If you fire both client-side (gtag.js) AND server-side (MP), GA4 may count
 * the event twice. To prevent this, pass the same `client_id` and optionally
 * `event_id` in both calls. GA4 will deduplicate based on event_id.
 *
 * REFERENCE:
 * https://developers.google.com/analytics/devguides/collection/protocol/ga4
 */

/**
 * Configuration — replace with real values in production.
 *
 * GA4_MEASUREMENT_ID: Found in GA4 → Admin → Data Streams → Measurement ID
 *   Format: G-XXXXXXXXXX
 *
 * GA4_API_SECRET: Found in GA4 → Admin → Data Streams → Measurement Protocol API secrets
 *   Format: A random string like "abc123XYZ-abc123"
 */
const GA4_MEASUREMENT_ID = process.env["GA4_MEASUREMENT_ID"] ?? "G-XXXXXXXXXX"; // TODO: Replace
const GA4_API_SECRET = process.env["GA4_API_SECRET"] ?? "REPLACE_WITH_SECRET";  // TODO: Replace
const GA4_MP_ENDPOINT = "https://www.google-analytics.com/mp/collect";

/**
 * A single GA4 Measurement Protocol event.
 * Reference: https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference/events
 */
export interface GA4Event {
  name: string;
  params?: Record<string, string | number | boolean | null>;
}

/**
 * The full payload structure for the GA4 Measurement Protocol.
 */
export interface GA4MeasurementProtocolPayload {
  client_id: string;      // Unique identifier for the browser/device
  user_id?: string;       // Optional: your own user identifier (if logged in)
  timestamp_micros?: number; // Event timestamp in microseconds (for backdating)
  events: GA4Event[];
}

/**
 * Send one or more events to GA4 via the Measurement Protocol.
 *
 * This function is intentionally commented out to prevent accidental sends
 * to a real GA4 property in a demo environment. Uncomment and configure
 * the environment variables when you're ready to use it in production.
 *
 * @param payload - The events to send, including the client_id
 * @returns A Result object indicating success or failure
 */
export async function sendToGA4MeasurementProtocol(
  payload: GA4MeasurementProtocolPayload
): Promise<{ success: boolean; status?: number; error?: string }> {
  // ⚠️  DEMO MODE: Measurement Protocol calls are simulated, not actually sent.
  // To activate, remove the early return below and set the env vars above.
  const isDemoMode = GA4_MEASUREMENT_ID === "G-XXXXXXXXXX";

  if (isDemoMode) {
    console.log("[GA4 MP] DEMO MODE — would send:", JSON.stringify(payload, null, 2));
    return { success: true };
  }

  // ─── REAL IMPLEMENTATION (uncomment when ready) ───────────────────────────
  //
  // const url = `${GA4_MP_ENDPOINT}?measurement_id=${GA4_MEASUREMENT_ID}&api_secret=${GA4_API_SECRET}`;
  //
  // const response = await fetch(url, {
  //   method: "POST",
  //   headers: { "Content-Type": "application/json" },
  //   body: JSON.stringify(payload),
  // });
  //
  // if (!response.ok) {
  //   const text = await response.text();
  //   console.error("[GA4 MP] Error response:", response.status, text);
  //   return { success: false, status: response.status, error: text };
  // }
  //
  // return { success: true, status: response.status };
  // ─────────────────────────────────────────────────────────────────────────

  return { success: true };
}

/**
 * Build a GA4 client_id from the attribution session_id.
 *
 * GA4's client_id normally comes from the _ga cookie set by gtag.js.
 * When tracking server-side without a browser cookie, we derive a stable
 * identifier from the session's attribution data.
 *
 * In production: read the _ga cookie value from the incoming request cookies.
 * Format of _ga cookie: "GA1.1.<randomNumber>.<timestamp>"
 * The client_id is the last two parts: "<randomNumber>.<timestamp>"
 */
export function buildClientId(sessionId: string): string {
  // In production, extract from the _ga cookie:
  // const gaCookie = req.cookies._ga;
  // if (gaCookie) return gaCookie.split('.').slice(2).join('.');

  // Fallback: use session_id as the client identifier
  return `server-side.${sessionId}`;
}

/**
 * Helper: forward a "generate_lead" event to GA4 via Measurement Protocol.
 * Call this from the POST /track-lead route after storing the event.
 */
export async function forwardLeadToGA4(options: {
  sessionId: string;
  value?: number;
  currency?: string;
  serviceType?: string;
}): Promise<void> {
  const clientId = buildClientId(options.sessionId);

  await sendToGA4MeasurementProtocol({
    client_id: clientId,
    events: [
      {
        name: "generate_lead",
        params: {
          currency: options.currency ?? "USD",
          value: options.value ?? 150,
          // Custom dimension: service type (configure in GA4 custom definitions)
          service_type: options.serviceType ?? "unknown",
        },
      },
    ],
  });
}

/**
 * Helper: forward a "phone_call" event to GA4 via Measurement Protocol.
 */
export async function forwardPhoneClickToGA4(options: {
  sessionId: string;
  source?: string;
}): Promise<void> {
  const clientId = buildClientId(options.sessionId);

  await sendToGA4MeasurementProtocol({
    client_id: clientId,
    events: [
      {
        name: "phone_call",
        params: {
          call_source: options.source ?? "website",
          phone_number: "7705550199",
        },
      },
    ],
  });
}
