/**
 * Source Normalization Utility
 * ============================
 *
 * Buckets raw UTM values and click IDs into canonical attribution labels.
 * Used by the track-session upsert, lead insert paths, and the admin
 * sources endpoint so every lead has a clean, queryable attribution bucket.
 *
 * Canonical buckets:
 *   google_cpc      — Google Ads paid click (gclid or google/cpc)
 *   facebook_paid   — Meta/Facebook paid click (fbclid or facebook/cpc)
 *   tiktok_paid     — TikTok paid click (tiktok/cpc)
 *   organic         — Search engine organic (utm_medium === "organic")
 *   email           — Email marketing (utm_medium === "email")
 *   referral        — Referral traffic (utm_medium === "referral")
 *   direct          — No UTM params or explicit "direct"
 *   other           — Anything that doesn't match the above
 *
 * // @test
 * const assert = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`Expected ${b}, got ${a}`); };
 * assert(normalizeSource("google", "cpc", "gclid123", null), "google_cpc");
 * assert(normalizeSource(null, null, "gclid123", null), "google_cpc");
 * assert(normalizeSource("facebook", "cpc", null, null), "facebook_paid");
 * assert(normalizeSource(null, null, null, "fbclid123"), "facebook_paid");
 * assert(normalizeSource("tiktok", "cpc", null, null), "tiktok_paid");
 * assert(normalizeSource("google", "organic", null, null), "organic");
 * assert(normalizeSource(null, "organic", null, null), "organic");
 * assert(normalizeSource(null, "email", null, null), "email");
 * assert(normalizeSource("newsletter", "email", null, null), "email");
 * assert(normalizeSource(null, "referral", null, null), "referral");
 * assert(normalizeSource("yelp", "referral", null, null), "referral");
 * assert(normalizeSource(null, null, null, null), "direct");
 * assert(normalizeSource("direct", null, null, null), "direct");
 * assert(normalizeSource("(direct)", "(none)", null, null), "direct");
 * assert(normalizeSource("bing", "cpc", null, null), "other");
 * assert(normalizeSource("twitter", "social", null, null), "other");
 */

export type NormalizedSource =
  | "google_cpc"
  | "facebook_paid"
  | "tiktok_paid"
  | "organic"
  | "email"
  | "referral"
  | "direct"
  | "other";

/**
 * Normalize raw UTM + click-ID values into a canonical attribution bucket.
 *
 * @param utm_source   — raw utm_source value (may be null/undefined)
 * @param utm_medium   — raw utm_medium value (may be null/undefined)
 * @param gclid        — Google Ads click ID (presence implies google_cpc)
 * @param fbclid       — Facebook click ID (presence implies facebook_paid)
 */
export function normalizeSource(
  utm_source: string | null | undefined,
  utm_medium: string | null | undefined,
  gclid: string | null | undefined,
  fbclid: string | null | undefined,
): NormalizedSource {
  const src = (utm_source ?? "").toLowerCase().trim();
  const med = (utm_medium ?? "").toLowerCase().trim();

  if (gclid || (src.includes("google") && med === "cpc")) return "google_cpc";

  if (fbclid || ((src.startsWith("facebook") || src === "fb" || src === "meta") && (med === "cpc" || med === "paid"))) {
    return "facebook_paid";
  }

  if (src.startsWith("tiktok") && (med === "cpc" || med === "paid")) return "tiktok_paid";

  if (med === "organic") return "organic";
  if (med === "email") return "email";
  if (med === "referral") return "referral";

  if (!src || src === "direct" || src === "(direct)") return "direct";
  if (med === "(none)" && (!src || src === "(direct)")) return "direct";

  return "other";
}

/**
 * Human-readable label for each canonical bucket — used in admin dashboard
 * display and Notion properties.
 */
export const NORMALIZED_SOURCE_LABELS: Record<NormalizedSource, string> = {
  google_cpc: "Google Ads",
  facebook_paid: "Facebook / Meta Ads",
  tiktok_paid: "TikTok Ads",
  organic: "Organic Search",
  email: "Email",
  referral: "Referral",
  direct: "Direct",
  other: "Other",
};
