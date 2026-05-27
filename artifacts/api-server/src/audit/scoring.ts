/**
 * Audit scoring engine.
 *
 * Six sub-scores (0–100) feed a weighted composite Opportunity Score (0–100),
 * where HIGHER = BIGGER opportunity to help. A 1.15× multiplier applies in
 * priority MSAs (Atlanta / Augusta); paid_social and paid_search use neutral
 * 50/100 when their underlying signals aren't fetched yet (v1).
 */

import type {
  GooglePlacesResult,
  PsiResult,
  SubScores,
  TechDetection,
} from "./types";

const WEIGHTS = {
  visibility: 0.2,
  conversion: 0.2,
  paid_social: 0.15,
  paid_search: 0.15,
  tracking: 0.15,
  reputation: 0.15,
} as const;

// ─── Sub-score functions ────────────────────────────────────────────────

export function scoreVisibility(places: GooglePlacesResult | null): number {
  if (!places) return 50;
  const reviews = places.user_ratings_total ?? 0;
  const rating = places.rating ?? 0;

  // Fewer reviews + lower rating = MORE opportunity. Cap at 100.
  let score = 0;
  if (reviews < 25) score += 50;
  else if (reviews < 75) score += 35;
  else if (reviews < 200) score += 20;
  else if (reviews < 500) score += 10;
  else score += 0;

  if (rating === 0) score += 30; // unknown / unclaimed
  else if (rating < 3.5) score += 50;
  else if (rating < 4.0) score += 35;
  else if (rating < 4.3) score += 20;
  else if (rating < 4.6) score += 10;
  else score += 0;

  return Math.min(100, score);
}

export function scoreConversion(psi: PsiResult | null): number {
  if (!psi) return 50;
  let opportunity = 0;

  if (psi.mobile_score === null) opportunity += 25;
  else if (psi.mobile_score < 40) opportunity += 45;
  else if (psi.mobile_score < 60) opportunity += 30;
  else if (psi.mobile_score < 80) opportunity += 15;
  else opportunity += 5;

  if (!psi.has_click_to_call) opportunity += 20;
  if (!psi.has_form) opportunity += 15;
  if (!psi.has_above_fold_cta) opportunity += 20;

  return Math.min(100, opportunity);
}

export function scoreTracking(tech: TechDetection | null): number {
  if (!tech) return 50;
  let missing = 0;
  if (!tech.gtm) missing += 1;
  if (!tech.ga4) missing += 1;
  if (!tech.meta_pixel) missing += 1;
  if (!tech.callrail) missing += 1;
  // 4 missing = 100, 0 missing = 10 (always some opportunity to improve)
  return Math.min(100, 10 + missing * 22);
}

export function scoreReputation(places: GooglePlacesResult | null): number {
  if (!places) return 50;
  const reviews = places.reviews ?? [];
  if (reviews.length === 0) return 70;
  const now = Date.now() / 1000;
  const ninetyDays = 90 * 24 * 60 * 60;
  const recent = reviews.filter(
    (r) => typeof r.time === "number" && now - r.time < ninetyDays,
  ).length;
  // High recent-review velocity = LOW opportunity. Low velocity = HIGH.
  if (recent >= 5) return 20;
  if (recent >= 2) return 40;
  if (recent >= 1) return 55;
  return 75;
}

// paid_social / paid_search rely on Meta Ad Library + SerpAPI which v1
// doesn't fetch. Per the open-question decision, return neutral 50.
export function scorePaidSocial(): number {
  return 50;
}

export function scorePaidSearch(): number {
  return 50;
}

// ─── Composite ──────────────────────────────────────────────────────────

export function computeOpportunityScore(
  subScores: SubScores,
  opts: { isPriorityMsa: boolean; hasAgency: boolean },
): number {
  const get = (v: number | null) => (v === null ? 50 : v);
  const base =
    get(subScores.visibility) * WEIGHTS.visibility +
    get(subScores.conversion) * WEIGHTS.conversion +
    get(subScores.paid_social) * WEIGHTS.paid_social +
    get(subScores.paid_search) * WEIGHTS.paid_search +
    get(subScores.tracking) * WEIGHTS.tracking +
    get(subScores.reputation) * WEIGHTS.reputation;

  const geoMultiplier = opts.isPriorityMsa ? 1.15 : 1;
  const agencyDampener = opts.hasAgency ? 0.85 : 1;

  return Math.round(Math.min(100, base * geoMultiplier * agencyDampener));
}

export function classifyDifficulty(
  subScores: SubScores,
): "easy" | "medium" | "hard" {
  const tracking = subScores.tracking ?? 50;
  const conversion = subScores.conversion ?? 50;
  const sum = tracking + conversion;
  if (sum < 80) return "easy";
  if (sum < 140) return "medium";
  return "hard";
}

// ─── Talking-point generator (template-based, no LLM in v1) ────────────

export function generateTalkingPoints(
  places: GooglePlacesResult | null,
  psi: PsiResult | null,
  tech: TechDetection | null,
): string[] {
  const points: string[] = [];

  if (places) {
    const reviews = places.user_ratings_total ?? 0;
    const rating = places.rating ?? 0;
    if (reviews > 0 && reviews < 50) {
      points.push(
        `Only ${reviews} Google reviews — a 90-day review-velocity push could double their local rank.`,
      );
    } else if (rating > 0 && rating < 4.0) {
      points.push(
        `${rating.toFixed(1)}★ average rating drags every paid click — a review-response cadence is the cheapest unlock.`,
      );
    } else if (reviews >= 50 && rating >= 4.3) {
      points.push(
        `${reviews} reviews at ${rating.toFixed(1)}★ — they're a credible brand, but I bet that demand isn't being captured in paid.`,
      );
    }
  }

  if (psi) {
    if (psi.mobile_score !== null && psi.mobile_score < 50) {
      points.push(
        `Mobile PageSpeed score is ${psi.mobile_score}/100 — over half their mobile visitors are bouncing before the site loads.`,
      );
    }
    if (!psi.has_click_to_call) {
      points.push(
        `No tap-to-call link on the homepage — the single highest-converting CTA for home service is missing.`,
      );
    } else if (!psi.has_above_fold_cta) {
      points.push(
        `Their homepage has no above-the-fold call-to-action — visitors have to scroll to convert.`,
      );
    }
  }

  if (tech) {
    const missingTracking: string[] = [];
    if (!tech.gtm) missingTracking.push("GTM");
    if (!tech.ga4) missingTracking.push("GA4");
    if (!tech.meta_pixel) missingTracking.push("Meta Pixel");
    if (missingTracking.length >= 2) {
      points.push(
        `No ${missingTracking.join(", ")} detected — they're flying blind on attribution and can't run Meta ads productively.`,
      );
    } else if (!tech.callrail && tech.ga4) {
      points.push(
        `GA4 is installed but no call tracking — every phone lead is invisible to their attribution stack.`,
      );
    }
  }

  // Always return three, padding with safe defaults if needed.
  const fallbacks = [
    `Their digital footprint has room to grow in the ${places?.formatted_address?.split(",").slice(-3, -2)[0]?.trim() ?? "Metro Atlanta"} market.`,
    `A 90-day visibility + tracking foundation could compound their organic momentum.`,
    `They're a fit for the incubation track — small enough to move fast, established enough to monetize quickly.`,
  ];
  while (points.length < 3) points.push(fallbacks[points.length] ?? fallbacks[0]!);
  return points.slice(0, 3);
}
