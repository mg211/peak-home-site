/**
 * Phone Number Configuration
 * ==========================
 *
 * Single source of truth for the business phone number displayed on the site.
 *
 * When Twilio call tracking is active, set ONE env var in the hvac-website
 * artifact and both the display text and tel: links update automatically:
 *
 *   VITE_DISPLAY_PHONE="(770) 555-0100"   ← formatted display string
 *
 * `TEL_PHONE` (used in href="tel:…") is derived automatically from
 * VITE_DISPLAY_PHONE by stripping non-digit characters, so you only need to
 * set one variable. You can override the tel: value independently if needed:
 *
 *   VITE_TEL_PHONE="+17705550100"  ← E.164 override (optional)
 *
 * When neither var is set the site falls back to the real business number.
 *
 * ⚠ IMPORTANT: If you only set VITE_DISPLAY_PHONE and leave VITE_TEL_PHONE
 * unset, the tel: link is derived from VITE_DISPLAY_PHONE — callers dial the
 * Twilio number and the call is tracked.  Never set VITE_DISPLAY_PHONE to the
 * Twilio number while leaving VITE_TEL_PHONE pointing at the real business
 * line — that would show the tracking number but route calls around Twilio.
 */

/** Formatted phone number shown in buttons and link text, e.g. "(404) 580-3535" */
export const DISPLAY_PHONE: string =
  (import.meta.env.VITE_DISPLAY_PHONE as string | undefined) ?? "(404) 580-3535";

/**
 * Normalise a display-format phone string to E.164 for use in tel: links.
 * Strips all non-digit characters and prepends the US country code (+1) if
 * the result is a 10-digit number.
 *
 * Examples:
 *   "(404) 580-3535"  →  "+14045803535"
 *   "+1 (770) 555-0100"  →  "+17705550100"
 */
function toE164(display: string): string {
  const digits = display.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  // Fallback: prepend + and return as-is (handles international numbers)
  return `+${digits}`;
}

const _viteDisplayPhone = import.meta.env.VITE_DISPLAY_PHONE as string | undefined;
const _viteTelPhone = import.meta.env.VITE_TEL_PHONE as string | undefined;

/**
 * E.164 phone number for href="tel:…" links, e.g. "+14045803535".
 *
 * Resolution order:
 *   1. VITE_TEL_PHONE env var (explicit override)
 *   2. VITE_DISPLAY_PHONE env var normalised to E.164 (derived automatically)
 *   3. Hardcoded fallback "+14045803535"
 *
 * This ensures that setting only VITE_DISPLAY_PHONE is sufficient: both the
 * displayed number and the tel: link point to the Twilio number, so every
 * click-to-call goes through Twilio and is tracked.
 */
export const TEL_PHONE: string =
  _viteTelPhone ??
  (_viteDisplayPhone ? toE164(_viteDisplayPhone) : "+14045803535");
