/**
 * Phone Number Normalization Utility
 * ====================================
 *
 * Strips formatting and normalizes US phone numbers to E.164 format
 * (+1XXXXXXXXXX). This ensures consistent matching across platforms
 * (Meta CAPI, TikTok Events API, CallRail) when hashing for deduplication.
 *
 * Rules:
 *   - Strip all non-digit characters
 *   - If the result is 10 digits, prepend "+1" (US number)
 *   - If the result is 11 digits and starts with "1", prepend "+"
 *   - Otherwise return the original string unchanged
 *
 * // @test
 * const assert = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`Expected ${b}, got ${a}`); };
 * assert(normalizePhone("(770) 555-0199"), "+17705550199");
 * assert(normalizePhone("770-555-0199"), "+17705550199");
 * assert(normalizePhone("7705550199"), "+17705550199");
 * assert(normalizePhone("+17705550199"), "+17705550199");
 * assert(normalizePhone("17705550199"), "+17705550199");
 * assert(normalizePhone("770.555.0199"), "+17705550199");
 * assert(normalizePhone("  770 555 0199  "), "+17705550199");
 * assert(normalizePhone(null), null);
 * assert(normalizePhone(undefined), null);
 * assert(normalizePhone("not-a-phone"), "not-a-phone");
 */

/**
 * Normalize a phone number string to E.164 format (+1XXXXXXXXXX) for US numbers.
 * Returns null for null/undefined inputs, and the original string for values
 * that can't be normalized to a recognizable US format.
 */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;

  const digits = phone.replace(/\D/g, "");

  if (digits.length === 10) {
    return `+1${digits}`;
  }

  if (digits.length === 11 && digits.startsWith("1")) {
    return `+${digits}`;
  }

  return phone.trim() || null;
}
