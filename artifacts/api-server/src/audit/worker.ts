/**
 * Postgres-backed job worker for audit signal fetching + scoring.
 *
 * Polls `audit_jobs` every few seconds, claims up to N=3 concurrent jobs
 * via SELECT ... FOR UPDATE SKIP LOCKED, runs the matching crawler, writes
 * the payload to `raw_signals`, and (when all signals are present) computes
 * the audit and writes to `audits`.
 *
 * Sources handled:
 *   - psi           → PageSpeed Insights crawler + HTML scan
 *   - wappalyzer    → lightweight tech detection
 *   - google_places → Place Details refresh (with reviews)
 *   - score         → compute final audit row
 *
 * Started from app bootstrap. Safe to run in a single instance; the SKIP
 * LOCKED claim makes it safe to run in multiple instances too.
 */

import { logger } from "../lib/logger";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db, auditJobsTable } from "@workspace/db";
import {
  claimNextJob,
  completeJob,
  retryJobWithBackoff,
  getBusinessById,
  getFreshSignal,
  saveSignal,
  saveAudit,
  enqueueJobs,
} from "./repo";
import { getPlaceDetails } from "./crawlers/google-places";
import { runPsi } from "./crawlers/psi";
import { detectTech } from "./crawlers/wappalyzer";
import {
  classifyDifficulty,
  computeOpportunityScore,
  generateTalkingPoints,
  scoreConversion,
  scorePaidSearch,
  scorePaidSocial,
  scoreReputation,
  scoreTracking,
  scoreVisibility,
} from "./scoring";
import type {
  GooglePlacesResult,
  PsiResult,
  SubScores,
  TechDetection,
} from "./types";

const MAX_CONCURRENT = 3;
const POLL_INTERVAL_MS = 3000;

let runningJobs = 0;
let started = false;

async function runJob(job: {
  id: string;
  business_id: string;
  source: string;
  attempts: number;
}): Promise<void> {
  const business = await getBusinessById(job.business_id);
  if (!business) {
    await completeJob(job.id, "failed", "business not found");
    return;
  }

  try {
    switch (job.source) {
      case "psi": {
        if (!business.website_url) {
          await completeJob(job.id, "done", "no website");
          break;
        }
        const result = await runPsi(business.website_url);
        await saveSignal(business.id, "psi", result);
        await completeJob(job.id, "done");
        break;
      }
      case "wappalyzer": {
        if (!business.website_url) {
          await completeJob(job.id, "done", "no website");
          break;
        }
        const result = await detectTech(business.website_url);
        await saveSignal(business.id, "wappalyzer", result);
        await completeJob(job.id, "done");
        break;
      }
      case "google_places": {
        const result = await getPlaceDetails(business.gbp_place_id);
        if (result) await saveSignal(business.id, "google_places", result);
        await completeJob(job.id, "done");
        break;
      }
      case "score": {
        // Wait for enrichment to finish before computing the audit. If any
        // signal job for this business is still queued/running, defer.
        const pending = await db
          .select({ id: auditJobsTable.id })
          .from(auditJobsTable)
          .where(
            and(
              eq(auditJobsTable.business_id, business.id),
              ne(auditJobsTable.source, "score"),
              inArray(auditJobsTable.status, ["queued", "running"]),
            ),
          )
          .limit(1);
        if (pending.length > 0) {
          await db
            .update(auditJobsTable)
            .set({
              status: "queued",
              scheduled_for: new Date(Date.now() + 15_000),
              last_error: "waiting on signal jobs",
            })
            .where(eq(auditJobsTable.id, job.id));
          break;
        }
        await computeAndStoreAudit(business.id);
        await completeJob(job.id, "done");
        break;
      }
      default:
        await completeJob(job.id, "failed", `unknown source ${job.source}`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error(
      { err, job_id: job.id, attempts: job.attempts },
      "[audit-worker] job failed; scheduling retry with backoff",
    );
    await retryJobWithBackoff(job.id, job.attempts, message);
  }
}

async function computeAndStoreAudit(businessId: string): Promise<void> {
  const business = await getBusinessById(businessId);
  if (!business) return;

  const [placesSig, psiSig, techSig] = await Promise.all([
    getFreshSignal(businessId, "google_places"),
    getFreshSignal(businessId, "psi"),
    getFreshSignal(businessId, "wappalyzer"),
  ]);

  const places = (placesSig?.payload as GooglePlacesResult | null) ?? null;
  const psi = (psiSig?.payload as PsiResult | null) ?? null;
  const tech = (techSig?.payload as TechDetection | null) ?? null;

  const subScores: SubScores = {
    visibility: scoreVisibility(places),
    conversion: psi ? scoreConversion(psi) : null,
    paid_social: scorePaidSocial(),
    paid_search: scorePaidSearch(),
    tracking: tech ? scoreTracking(tech) : null,
    reputation: scoreReputation(places),
  };

  const opportunity = computeOpportunityScore(subScores, {
    isPriorityMsa: business.msa === "metro_atlanta" || business.msa === "augusta",
    hasAgency: false, // v1: no agency detection yet
  });
  const difficulty = classifyDifficulty(subScores);
  const talkingPoints = generateTalkingPoints(places, psi, tech);

  await saveAudit({
    business_id: businessId,
    opportunity_score: opportunity,
    sub_scores: subScores as unknown as Record<string, number | null>,
    talking_points: talkingPoints,
    incubation_difficulty: difficulty,
  });
}

export async function enqueueFullAudit(businessId: string): Promise<void> {
  await enqueueJobs(businessId, ["psi", "wappalyzer", "google_places"]);
  // The score job runs only when no signal jobs remain queued/running for
  // this business; if any are still pending it defers itself (+15s) until
  // they finish. Start it with a small head start to avoid hammering.
  await db.insert(auditJobsTable).values({
    business_id: businessId,
    source: "score",
    scheduled_for: new Date(Date.now() + 15_000),
  });
}

async function tick(): Promise<void> {
  while (runningJobs < MAX_CONCURRENT) {
    const job = await claimNextJob();
    if (!job) return;
    runningJobs += 1;
    runJob(job)
      .catch((err) => logger.error({ err }, "[audit-worker] runJob threw"))
      .finally(() => {
        runningJobs -= 1;
      });
  }
}

export function startAuditWorker(): void {
  if (started) return;
  started = true;
  logger.info("[audit-worker] starting poll loop");
  const loop = async () => {
    try {
      await tick();
    } catch (err) {
      logger.error({ err }, "[audit-worker] tick error");
    } finally {
      setTimeout(loop, POLL_INTERVAL_MS);
    }
  };
  loop();
}
