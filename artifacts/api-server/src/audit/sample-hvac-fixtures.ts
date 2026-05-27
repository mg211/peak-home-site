/**
 * Sample HVAC fixtures for the "Seed sample HVAC leads" admin action.
 *
 * Each fixture is a realistic Metro Atlanta HVAC SMB inserted directly
 * into the businesses + contacts + audits tables without calling Google
 * Places. The synthetic `gbp_place_id` is prefixed `seed:hvac:` so the
 * seeder can dedupe idempotently and a future wipe endpoint can target
 * them by prefix.
 *
 * Pipeline statuses are mixed (~8 audited, ~4 identified) so the
 * dashboard shows both states. Audited rows get a stub audit row so the
 * drip templates render with real talking points.
 *
 * Contact emails default to the operator's verified outreach sender so
 * `Send sequence` fired against a seed row lands in the operator's
 * inbox instead of a real prospect.
 */

import type { Vertical } from "./types";

export const SAMPLE_OPERATOR_EMAIL = "mauriceagibson2@gmail.com";

export interface SampleHvacFixture {
  business: {
    name: string;
    vertical: Vertical;
    city: string;
    state: string;
    msa: "metro_atlanta";
    website_url: string | null;
    phone: string | null;
    gbp_place_id: string;
    rating: number;
    review_count: number;
    lat: number | null;
    lng: number | null;
    pipeline_status: "identified" | "audited";
  };
  contact: {
    first_name: string;
    last_name: string;
    role: string;
    email: string;
    phone: string | null;
  };
  audit: {
    opportunity_score: number;
    sub_scores: {
      visibility: number;
      conversion: number;
      paid_social: number;
      paid_search: number;
      tracking: number;
      reputation: number;
    };
    talking_points: string[];
    incubation_difficulty: "easy" | "medium" | "hard";
  } | null;
}

export const SAMPLE_HVAC_FIXTURES: SampleHvacFixture[] = [
  {
    business: {
      name: "Cool Comfort HVAC",
      vertical: "hvac",
      city: "Atlanta",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://coolcomforthvac.example.com",
      phone: "(404) 555-0142",
      gbp_place_id: "seed:hvac:cool-comfort-atl",
      rating: 4.7,
      review_count: 312,
      lat: 33.749,
      lng: -84.388,
      pipeline_status: "audited",
    },
    contact: {
      first_name: "Marcus",
      last_name: "Bell",
      role: "Owner",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(404) 555-0142",
    },
    audit: {
      opportunity_score: 78,
      sub_scores: {
        visibility: 40,
        conversion: 65,
        paid_social: 80,
        paid_search: 75,
        tracking: 85,
        reputation: 20,
      },
      talking_points: [
        "No GA4 or Meta Pixel detected — every paid click is flying blind.",
        "312 reviews at 4.7★ is a strong reputation asset that isn't being surfaced on the homepage.",
        "Site loads in 5.2s on mobile (LCP) — slow enough to bleed 20%+ of paid traffic.",
      ],
      incubation_difficulty: "easy",
    },
  },
  {
    business: {
      name: "Peachtree Heating & Air",
      vertical: "hvac",
      city: "Marietta",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://peachtreeheatingair.example.com",
      phone: "(770) 555-0188",
      gbp_place_id: "seed:hvac:peachtree-marietta",
      rating: 4.5,
      review_count: 187,
      lat: 33.953,
      lng: -84.547,
      pipeline_status: "audited",
    },
    contact: {
      first_name: "Diana",
      last_name: "Wells",
      role: "Marketing Manager",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(770) 555-0188",
    },
    audit: {
      opportunity_score: 72,
      sub_scores: {
        visibility: 55,
        conversion: 60,
        paid_social: 90,
        paid_search: 30,
        tracking: 70,
        reputation: 35,
      },
      talking_points: [
        "Google Ads is detected but no Meta Pixel — leaving the entire Facebook/Instagram audience untapped.",
        "Click-to-call button is below the fold on mobile — competitors put it in the sticky header.",
        "Only 187 reviews despite being in business 12+ years — review-collection automation would close the gap.",
      ],
      incubation_difficulty: "easy",
    },
  },
  {
    business: {
      name: "Southern Skies Air Conditioning",
      vertical: "hvac",
      city: "Alpharetta",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://southernskiesac.example.com",
      phone: "(678) 555-0119",
      gbp_place_id: "seed:hvac:southern-skies-alpharetta",
      rating: 4.8,
      review_count: 421,
      lat: 34.075,
      lng: -84.294,
      pipeline_status: "audited",
    },
    contact: {
      first_name: "Tyrone",
      last_name: "Hayes",
      role: "Owner",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(678) 555-0119",
    },
    audit: {
      opportunity_score: 64,
      sub_scores: {
        visibility: 30,
        conversion: 50,
        paid_search: 60,
        paid_social: 70,
        tracking: 80,
        reputation: 15,
      },
      talking_points: [
        "Highest-rated HVAC in Alpharetta (4.8★, 421 reviews) but landing page doesn't display rating — instant trust signal being wasted.",
        "GA4 is installed but no conversion events are firing — can't optimize ads without conversion data.",
        "No CallRail or call tracking — phone leads aren't attributable to source.",
      ],
      incubation_difficulty: "medium",
    },
  },
  {
    business: {
      name: "Atlanta Climate Pros",
      vertical: "hvac",
      city: "Sandy Springs",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://atlclimatepros.example.com",
      phone: "(404) 555-0173",
      gbp_place_id: "seed:hvac:atl-climate-pros-sandy-springs",
      rating: 4.3,
      review_count: 96,
      lat: 33.924,
      lng: -84.378,
      pipeline_status: "audited",
    },
    contact: {
      first_name: "Rachel",
      last_name: "Ortiz",
      role: "Operations Lead",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(404) 555-0173",
    },
    audit: {
      opportunity_score: 81,
      sub_scores: {
        visibility: 70,
        conversion: 75,
        paid_social: 85,
        paid_search: 85,
        tracking: 90,
        reputation: 55,
      },
      talking_points: [
        "No tracking pixels of any kind detected — GA4, Meta, GTM all missing.",
        "Site has a contact form but no above-the-fold CTA on mobile.",
        "Review velocity has dropped from ~6/month to ~1/month over the last 6 months.",
      ],
      incubation_difficulty: "easy",
    },
  },
  {
    business: {
      name: "Roswell Heating Co.",
      vertical: "hvac",
      city: "Roswell",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://roswellheating.example.com",
      phone: "(770) 555-0124",
      gbp_place_id: "seed:hvac:roswell-heating",
      rating: 4.6,
      review_count: 245,
      lat: 34.023,
      lng: -84.362,
      pipeline_status: "audited",
    },
    contact: {
      first_name: "Brian",
      last_name: "Carmichael",
      role: "Owner",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(770) 555-0124",
    },
    audit: {
      opportunity_score: 58,
      sub_scores: {
        visibility: 45,
        conversion: 55,
        paid_search: 40,
        paid_social: 60,
        tracking: 65,
        reputation: 25,
      },
      talking_points: [
        "Running Google Ads on brand terms only — wide opportunity on competitor and service-area keywords.",
        "Homepage hero focuses on services, not on the 4.6★ trust signal.",
        "No retargeting pixel — visitors who don't convert are never re-engaged.",
      ],
      incubation_difficulty: "medium",
    },
  },
  {
    business: {
      name: "Duluth Air Experts",
      vertical: "hvac",
      city: "Duluth",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://duluthairexperts.example.com",
      phone: "(678) 555-0156",
      gbp_place_id: "seed:hvac:duluth-air-experts",
      rating: 4.4,
      review_count: 138,
      lat: 34.002,
      lng: -84.144,
      pipeline_status: "audited",
    },
    contact: {
      first_name: "Priya",
      last_name: "Shah",
      role: "Owner",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(678) 555-0156",
    },
    audit: {
      opportunity_score: 69,
      sub_scores: {
        visibility: 50,
        conversion: 70,
        paid_social: 75,
        paid_search: 65,
        tracking: 75,
        reputation: 40,
      },
      talking_points: [
        "Website is mobile-responsive but the contact form has 9 fields — industry standard is 3.",
        "GTM is installed but only firing 1 tag — clearly never finished.",
        "Estimated $1,200/mo wasted on broad-match Google Ads without negative keywords.",
      ],
      incubation_difficulty: "easy",
    },
  },
  {
    business: {
      name: "Brookhaven HVAC Specialists",
      vertical: "hvac",
      city: "Brookhaven",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://brookhavenhvacspecialists.example.com",
      phone: "(404) 555-0198",
      gbp_place_id: "seed:hvac:brookhaven-specialists",
      rating: 4.9,
      review_count: 89,
      lat: 33.866,
      lng: -84.337,
      pipeline_status: "audited",
    },
    contact: {
      first_name: "Evan",
      last_name: "Park",
      role: "General Manager",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(404) 555-0198",
    },
    audit: {
      opportunity_score: 75,
      sub_scores: {
        visibility: 65,
        conversion: 60,
        paid_search: 85,
        paid_social: 80,
        tracking: 70,
        reputation: 10,
      },
      talking_points: [
        "4.9★ rating is elite tier but only 89 reviews — much lower than competitors.",
        "Zero paid presence on Google or Meta despite premium quality signal.",
        "Site has no schema markup — losing rich-result placement in search.",
      ],
      incubation_difficulty: "easy",
    },
  },
  {
    business: {
      name: "Smyrna Heating & Cooling",
      vertical: "hvac",
      city: "Smyrna",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://smyrnaheatingcooling.example.com",
      phone: "(770) 555-0107",
      gbp_place_id: "seed:hvac:smyrna-heating-cooling",
      rating: 4.2,
      review_count: 213,
      lat: 33.884,
      lng: -84.514,
      pipeline_status: "audited",
    },
    contact: {
      first_name: "Linda",
      last_name: "McCray",
      role: "Owner",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(770) 555-0107",
    },
    audit: {
      opportunity_score: 62,
      sub_scores: {
        visibility: 40,
        conversion: 65,
        paid_social: 70,
        paid_search: 55,
        tracking: 60,
        reputation: 50,
      },
      talking_points: [
        "Review rating slipped from 4.6★ to 4.2★ over 12 months — no review-response strategy visible.",
        "Mobile page speed 38/100 — major conversion drag.",
        "Meta Ads detected but pixel isn't firing purchase/lead events.",
      ],
      incubation_difficulty: "medium",
    },
  },
  {
    business: {
      name: "Decatur Air & Heat",
      vertical: "hvac",
      city: "Decatur",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://decaturairandheat.example.com",
      phone: "(404) 555-0166",
      gbp_place_id: "seed:hvac:decatur-air-heat",
      rating: 4.6,
      review_count: 174,
      lat: 33.774,
      lng: -84.296,
      pipeline_status: "identified",
    },
    contact: {
      first_name: "Anthony",
      last_name: "Russo",
      role: "Owner",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(404) 555-0166",
    },
    audit: {
      opportunity_score: 67,
      sub_scores: {
        visibility: 50,
        conversion: 55,
        paid_social: 75,
        paid_search: 70,
        tracking: 80,
        reputation: 30,
      },
      talking_points: [
        "No GA4 events firing — paid clicks can't be attributed to leads.",
        "Mobile site has no sticky click-to-call — losing 30%+ of mobile conversions.",
        "174 reviews at 4.6★ but homepage doesn't display rating or testimonials above the fold.",
      ],
      incubation_difficulty: "easy",
    },
  },
  {
    business: {
      name: "Kennesaw Comfort Systems",
      vertical: "hvac",
      city: "Kennesaw",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://kennesawcomfort.example.com",
      phone: "(770) 555-0135",
      gbp_place_id: "seed:hvac:kennesaw-comfort",
      rating: 4.4,
      review_count: 102,
      lat: 34.024,
      lng: -84.617,
      pipeline_status: "identified",
    },
    contact: {
      first_name: "Sofia",
      last_name: "Nguyen",
      role: "Marketing Coordinator",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(770) 555-0135",
    },
    audit: {
      opportunity_score: 71,
      sub_scores: {
        visibility: 60,
        conversion: 70,
        paid_social: 80,
        paid_search: 75,
        tracking: 85,
        reputation: 35,
      },
      talking_points: [
        "Zero tracking infrastructure — no GA4, no GTM, no Meta Pixel.",
        "Only 102 reviews despite 8+ years in business — review-collection automation overdue.",
        "Site loads in 6.1s on mobile — easily a 25% conversion lift available.",
      ],
      incubation_difficulty: "easy",
    },
  },
  {
    business: {
      name: "Johns Creek HVAC Services",
      vertical: "hvac",
      city: "Johns Creek",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://johnscreekhvacservices.example.com",
      phone: "(678) 555-0148",
      gbp_place_id: "seed:hvac:johns-creek-services",
      rating: 4.5,
      review_count: 156,
      lat: 34.028,
      lng: -84.198,
      pipeline_status: "identified",
    },
    contact: {
      first_name: "Greg",
      last_name: "Tate",
      role: "Owner",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(678) 555-0148",
    },
    audit: {
      opportunity_score: 60,
      sub_scores: {
        visibility: 45,
        conversion: 60,
        paid_search: 55,
        paid_social: 65,
        tracking: 70,
        reputation: 40,
      },
      talking_points: [
        "Google Ads detected but no conversion tracking — can't optimize for cost-per-lead.",
        "Site copy is generic — no Johns Creek / North Fulton geo-targeting in titles or H1s.",
        "Phone number isn't a tel: link on mobile — extra friction on every call.",
      ],
      incubation_difficulty: "medium",
    },
  },
  {
    business: {
      name: "Dunwoody Premier Heating & Air",
      vertical: "hvac",
      city: "Dunwoody",
      state: "GA",
      msa: "metro_atlanta",
      website_url: "https://dunwoodypremierhvac.example.com",
      phone: "(770) 555-0192",
      gbp_place_id: "seed:hvac:dunwoody-premier",
      rating: 4.7,
      review_count: 263,
      lat: 33.946,
      lng: -84.335,
      pipeline_status: "identified",
    },
    contact: {
      first_name: "Karen",
      last_name: "Blakemore",
      role: "Owner",
      email: SAMPLE_OPERATOR_EMAIL,
      phone: "(770) 555-0192",
    },
    audit: {
      opportunity_score: 56,
      sub_scores: {
        visibility: 35,
        conversion: 50,
        paid_search: 60,
        paid_social: 65,
        tracking: 55,
        reputation: 20,
      },
      talking_points: [
        "4.7★ / 263 reviews is best-in-class for Dunwoody but isn't surfaced anywhere on the site.",
        "GA4 installed but only the default page_view event — no form_submit or call_click events.",
        "Running Google Ads on brand keywords only — missing the wider service-area opportunity.",
      ],
      incubation_difficulty: "medium",
    },
  },
];

export const SEED_HVAC_PLACE_ID_PREFIX = "seed:hvac:";
