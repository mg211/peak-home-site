/**
 * Lightweight tech-stack detector.
 *
 * Instead of the heavyweight `wappalyzer` npm package (which requires a
 * headless browser), we fetch the HTML directly and pattern-match for the
 * specific tags we care about: GTM, GA4, Meta Pixel, CallRail, HubSpot,
 * Google Ads conversion linker, Hotjar.
 *
 * This is intentionally conservative — false negatives are acceptable
 * (we'd rather show "not detected" than claim something exists when it
 * doesn't). A future upgrade can swap to the real wappalyzer package or
 * the hosted API if detection accuracy proves insufficient.
 */

import { logger } from "../../lib/logger";
import type { TechDetection } from "../types";

const SIGNATURES: Array<{ key: keyof Omit<TechDetection, "raw_matches">; patterns: RegExp[] }> = [
  {
    key: "gtm",
    patterns: [
      /googletagmanager\.com\/gtm\.js/i,
      /GTM-[A-Z0-9]{4,10}/,
    ],
  },
  {
    key: "ga4",
    patterns: [
      /G-[A-Z0-9]{8,12}/,
      /gtag\(['"]config['"],\s*['"]G-/i,
      /googletagmanager\.com\/gtag\/js/i,
    ],
  },
  {
    key: "meta_pixel",
    patterns: [
      /connect\.facebook\.net\/[^"']*\/fbevents\.js/i,
      /fbq\(['"]init['"]/i,
    ],
  },
  {
    key: "callrail",
    patterns: [
      /callrail\.com\/companies/i,
      /cdn\.callrail\.com/i,
    ],
  },
  {
    key: "hubspot",
    patterns: [
      /js\.hs-scripts\.com/i,
      /hs-analytics/i,
      /hsforms\.net/i,
    ],
  },
  {
    key: "google_ads",
    patterns: [
      /AW-\d{8,12}/,
      /googleadservices\.com\/pagead\/conversion/i,
    ],
  },
  {
    key: "hotjar",
    patterns: [
      /static\.hotjar\.com\/c\/hotjar/i,
      /hjid:\s*\d+/i,
    ],
  },
];

export async function detectTech(websiteUrl: string): Promise<TechDetection> {
  const detection: TechDetection = {
    gtm: false,
    ga4: false,
    meta_pixel: false,
    callrail: false,
    hubspot: false,
    google_ads: false,
    hotjar: false,
    raw_matches: [],
  };

  try {
    const response = await fetch(websiteUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; RapidResponseAudit/1.0; +https://rapidresponseatl.com)",
      },
      signal: AbortSignal.timeout(15000),
      redirect: "follow",
    });
    if (!response.ok) return detection;
    const html = (await response.text()).slice(0, 500_000);

    for (const sig of SIGNATURES) {
      for (const pattern of sig.patterns) {
        const match = html.match(pattern);
        if (match) {
          detection[sig.key] = true;
          if (detection.raw_matches.length < 20) {
            detection.raw_matches.push(`${sig.key}:${match[0].slice(0, 80)}`);
          }
          break;
        }
      }
    }
  } catch (err) {
    logger.warn({ err, websiteUrl }, "[Wappalyzer] fetch failed");
  }

  return detection;
}
