/**
 * Session Tracking Hook
 * ======================
 *
 * Fires `POST /api/tracking/session` exactly once per visitor session — keyed
 * off the `session_id` already stored in sessionStorage by `attribution.ts`.
 * A flag in sessionStorage stops the same tab from re-posting on every
 * navigation or hot-reload, and React StrictMode double-mounts are caught
 * by a module-level Set as a second line of defense.
 *
 * On a successful 2xx response the server-confirmed session_id is read from
 * the response body and persisted to localStorage so subsequent sessions and
 * tabs (e.g. /thank-you) can reference the same UUID.
 *
 * Failures are swallowed: server-side tracking is best-effort, never blocks
 * the page render.
 */

import { useEffect } from "react";
import { captureAttribution, persistSessionId } from "./attribution";

const FLAG_KEY = "rrhe_session_tracked";
const inflightOrDone = new Set<string>();

async function postSession(): Promise<void> {
  const attr = captureAttribution();
  if (!attr.session_id) return;
  if (inflightOrDone.has(attr.session_id)) return;
  if (sessionStorage.getItem(FLAG_KEY) === attr.session_id) return;
  inflightOrDone.add(attr.session_id);

  try {
    const res = await fetch("/api/tracking/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id:   attr.session_id,
        visitor_id:   attr.visitor_id,
        landing_page: attr.landing_page,
        referrer:     attr.referrer,
        utm_source:   attr.utm_source,
        utm_medium:   attr.utm_medium,
        utm_campaign: attr.utm_campaign,
        gclid:        attr.gclid,
        fbclid:       attr.fbclid,
        device_type:  attr.device_type,
        user_agent:   navigator.userAgent,
      }),
      credentials: "include",
    });

    if (res.ok) {
      try {
        const json = (await res.json()) as { success: boolean; session_id?: string };
        if (json.session_id) {
          persistSessionId(json.session_id);
        }
      } catch {
        // Response parsing failure — session still marked done
      }
      sessionStorage.setItem(FLAG_KEY, attr.session_id);
    } else {
      // Non-2xx — allow a later mount/navigation to retry.
      inflightOrDone.delete(attr.session_id);
    }
  } catch {
    // Best-effort; drop the flag so a later retry can succeed.
    inflightOrDone.delete(attr.session_id);
  }
}

export function useSessionTracking(): void {
  useEffect(() => {
    void postSession();
  }, []);
}
