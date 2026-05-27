/**
 * PageSpeed Insights crawler.
 *
 * Calls Google's PSI API for mobile strategy and extracts:
 *  - Lighthouse performance score (mobile)
 *  - Core Web Vitals (LCP, CLS)
 * Plus does a lightweight HTML fetch to detect:
 *  - click-to-call presence
 *  - form presence
 *  - above-the-fold CTA (a phone/Call button in first ~10KB of HTML)
 */

import { logger } from "../../lib/logger";
import type { PsiResult } from "../types";

function getApiKey(): string | null {
  const key = process.env["GOOGLE_PSI_API_KEY"];
  return key && key.length > 0 ? key : null;
}

export async function runPsi(websiteUrl: string): Promise<PsiResult> {
  const result: PsiResult = {
    mobile_score: null,
    lcp_ms: null,
    cls: null,
    has_click_to_call: false,
    has_form: false,
    has_above_fold_cta: false,
  };

  // 1. PSI lighthouse audit (mobile)
  const apiKey = getApiKey();
  if (apiKey) {
    try {
      const psiUrl = new URL(
        "https://www.googleapis.com/pagespeedonline/v5/runPagespeed",
      );
      psiUrl.searchParams.set("url", websiteUrl);
      psiUrl.searchParams.set("strategy", "mobile");
      psiUrl.searchParams.set("category", "performance");
      psiUrl.searchParams.set("key", apiKey);

      const response = await fetch(psiUrl.toString(), {
        signal: AbortSignal.timeout(45000),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          lighthouseResult?: {
            categories?: { performance?: { score?: number } };
            audits?: {
              "largest-contentful-paint"?: { numericValue?: number };
              "cumulative-layout-shift"?: { numericValue?: number };
            };
          };
        };
        const lh = data.lighthouseResult;
        const score = lh?.categories?.performance?.score;
        if (typeof score === "number") {
          result.mobile_score = Math.round(score * 100);
        }
        const lcp = lh?.audits?.["largest-contentful-paint"]?.numericValue;
        if (typeof lcp === "number") result.lcp_ms = Math.round(lcp);
        const cls = lh?.audits?.["cumulative-layout-shift"]?.numericValue;
        if (typeof cls === "number") result.cls = cls;
      } else {
        logger.warn(
          { status: response.status, websiteUrl },
          "[PSI] non-ok response",
        );
      }
    } catch (err) {
      logger.warn({ err, websiteUrl }, "[PSI] lighthouse fetch failed");
    }
  }

  // 2. Lightweight HTML inspection for conversion signals
  try {
    const htmlResp = await fetch(websiteUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; RapidResponseAudit/1.0; +https://rapidresponseatl.com)",
      },
      signal: AbortSignal.timeout(15000),
      redirect: "follow",
    });
    if (htmlResp.ok) {
      const html = (await htmlResp.text()).slice(0, 200_000);
      result.has_click_to_call = /href=["']tel:/i.test(html);
      result.has_form = /<form\b/i.test(html);
      const head = html.slice(0, 12_000);
      result.has_above_fold_cta =
        /href=["']tel:/i.test(head) ||
        /(call now|book now|schedule|get a quote|free estimate)/i.test(head);
    }
  } catch (err) {
    logger.warn({ err, websiteUrl }, "[PSI] HTML fetch failed");
  }

  return result;
}
