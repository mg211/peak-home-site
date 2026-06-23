/**
 * Phone Number Configuration
 * ==========================
 *
 * Single source of truth for the business phone number displayed on the site.
 *
 * When Twilio call tracking is active, set these env vars so the site shows
 * the Twilio tracking number instead of the direct business line:
 *
 *   VITE_DISPLAY_PHONE="+1 (770) 555-0100"   ← formatted display string
 *   VITE_TEL_PHONE="+17705550100"             ← E.164 for tel: links
 *
 * When the vars are not set, the site falls back to the real business number.
 * This means the site works without any configuration, and call tracking
 * activates simply by setting these two env vars.
 */

export const DISPLAY_PHONE: string =
  (import.meta.env.VITE_DISPLAY_PHONE as string | undefined) ?? "(404) 580-3535";

export const TEL_PHONE: string =
  (import.meta.env.VITE_TEL_PHONE as string | undefined) ?? "+14045803535";
