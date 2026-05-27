/**
 * Shared types for the audit subsystem.
 */

export const VERTICALS = [
  "hvac",
  "roofing",
  "electrical",
  "plumbing",
  "pest",
  "landscaping",
  "garage_door",
  "locksmith",
  "painting",
  "flooring",
  "handyman",
  "junk_removal",
] as const;
export type Vertical = (typeof VERTICALS)[number];

export const MSAS = ["metro_atlanta", "augusta"] as const;
export type Msa = (typeof MSAS)[number];

export const ATLANTA_CITIES: ReadonlySet<string> = new Set(
  [
    "atlanta",
    "marietta",
    "alpharetta",
    "roswell",
    "duluth",
    "sandy springs",
    "cumming",
    "norcross",
    "lawrenceville",
    "smyrna",
    "decatur",
    "kennesaw",
    "johns creek",
    "dunwoody",
    "tucker",
    "brookhaven",
  ].map((c) => c.toLowerCase()),
);

export const AUGUSTA_CITIES: ReadonlySet<string> = new Set(
  [
    "augusta",
    "evans",
    "martinez",
    "grovetown",
    "hephzibah",
    "north augusta",
    "fort gordon",
    "harlem",
    "thomson",
    "aiken",
  ].map((c) => c.toLowerCase()),
);

export function inferMsa(city: string): Msa | null {
  const c = city.trim().toLowerCase();
  if (ATLANTA_CITIES.has(c)) return "metro_atlanta";
  if (AUGUSTA_CITIES.has(c)) return "augusta";
  return null;
}

export const MSA_SEED_CITIES: Record<Msa, string> = {
  metro_atlanta: "Atlanta",
  augusta: "Augusta",
};

export const PIPELINE_STATUSES = [
  "identified",
  "audited",
  "outreach_sent",
  "replied",
  "discovery_booked",
  "discovery_completed",
  "incubating",
  "handed_off",
  "closed",
  "dropped",
] as const;
export type PipelineStatus = (typeof PIPELINE_STATUSES)[number];

export interface SubScores {
  visibility: number | null;
  conversion: number | null;
  paid_social: number | null;
  paid_search: number | null;
  tracking: number | null;
  reputation: number | null;
}

export interface TechDetection {
  gtm: boolean;
  ga4: boolean;
  meta_pixel: boolean;
  callrail: boolean;
  hubspot: boolean;
  google_ads: boolean;
  hotjar: boolean;
  raw_matches: string[];
}

export interface PsiResult {
  mobile_score: number | null;
  lcp_ms: number | null;
  cls: number | null;
  has_click_to_call: boolean;
  has_form: boolean;
  has_above_fold_cta: boolean;
}

export interface GooglePlacesResult {
  place_id: string;
  name: string;
  formatted_address?: string;
  rating?: number;
  user_ratings_total?: number;
  website?: string;
  formatted_phone_number?: string;
  international_phone_number?: string;
  geometry?: { location?: { lat: number; lng: number } };
  reviews?: Array<{
    author_name?: string;
    rating?: number;
    text?: string;
    time?: number;
  }>;
}

export const SIGNAL_TTL_MS = {
  google_places: 14 * 24 * 60 * 60 * 1000,
  wappalyzer: 30 * 24 * 60 * 60 * 1000,
  psi: 60 * 24 * 60 * 60 * 1000,
} as const;
