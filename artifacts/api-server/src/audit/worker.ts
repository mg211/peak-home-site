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
import {
  db,
  auditJobsTable,
  outreachAttemptsTable,
  outreachSequencesTable,
} from "@workspace/db";
import {
  claimNextJob,
  completeJob,
  retryJobWithBackoff,
  getBusinessById,
  getFreshSignal,
  saveSignal,
  saveAudit,
  enqueueJobs,
  claimDueSequences,
  advanceSequence,
  completeSequence,
  stopSequenceById,
  listContacts,
  recordOutreach,
  getLatestAudit,
  updatePipelineStatus,
} from "./repo";
import {
  isEmailConfigured,
  getFromAddress,
  sendOutreachEmail,
} from "./email-sender";
import { renderTemplate, type TemplateKey } from "./templates";
import { nextStepAfter } from "./sequences";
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
// Sequence scheduler polls less frequently than the signal job loop —
// drips are day-scale, so hourly is plenty in production. Override via
// env in tests/dev to run faster.
const SEQUENCE_TICK_INTERVAL_MS = Number(
  process.env["SEQUENCE_TICK_INTERVAL_MS"] ?? 60 * 60 * 1000,
);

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

// ─── Outreach sequence scheduler ─────────────────────────────────────────
//
// Walks every active `outreach_sequences` row whose `next_send_at` is in
// the past, sends the next templated touch, and either advances the row
// to the next step or marks it completed/stopped.
//
// Stop conditions checked here (defense in depth — repo hooks already
// stop sequences on reply/bounce/status changes):
//   - business has been replied/closed/dropped
//   - any outreach attempt for this business is replied or bounced
//   - no valid contact email available
//   - SendGrid is not configured (we stop with reason rather than spin)

async function tickSequences(): Promise<void> {
  const due = await claimDueSequences(25);
  if (due.length === 0) return;

  for (const seq of due) {
    try {
      await processSequence(seq.id);
    } catch (err) {
      logger.error(
        { err, sequence_id: seq.id },
        "[audit-worker] sequence processing failed",
      );
    }
  }
}

async function processSequence(sequenceId: string): Promise<void> {
  // Re-read the row so we never act on stale state if another tick or
  // a stop hook updated it between claim and process.
  const [seq] = await db
    .select()
    .from(outreachSequencesTable)
    .where(eq(outreachSequencesTable.id, sequenceId))
    .limit(1);
  if (!seq || seq.status !== "active") return;

  const business = await getBusinessById(seq.business_id);
  if (!business) {
    await stopSequenceById(seq.id, "business missing");
    return;
  }

  if (
    business.pipeline_status === "closed" ||
    business.pipeline_status === "dropped" ||
    business.pipeline_status === "replied"
  ) {
    await stopSequenceById(seq.id, `status:${business.pipeline_status}`);
    return;
  }

  // Any reply or bounce on prior outreach short-circuits the rest of the
  // sequence — covers the case where a webhook landed since enrollment.
  const blockers = await db
    .select({ id: outreachAttemptsTable.id, status: outreachAttemptsTable.status })
    .from(outreachAttemptsTable)
    .where(
      and(
        eq(outreachAttemptsTable.business_id, seq.business_id),
        inArray(outreachAttemptsTable.status, ["replied", "bounced"]),
      ),
    )
    .limit(1);
  if (blockers.length > 0) {
    await stopSequenceById(
      seq.id,
      blockers[0]!.status === "replied" ? "replied" : "bounced",
    );
    return;
  }

  if (!isEmailConfigured()) {
    await stopSequenceById(seq.id, "email not configured");
    return;
  }

  // Pick the recipient — prefer the enrollment-time contact if it's still
  // valid, fall back to the first valid contact on the business.
  const contacts = await listContacts(seq.business_id);
  let toEmail = seq.to_email;
  let contactId: string | null = seq.contact_id;
  const enrolledContact = contactId
    ? contacts.find((c) => c.id === contactId)
    : null;
  if (!enrolledContact || !enrolledContact.email_valid || !enrolledContact.email) {
    const fallback = contacts.find(
      (c) => c.email_valid && c.email && /.+@.+\..+/.test(c.email),
    );
    if (!fallback) {
      await stopSequenceById(seq.id, "no valid contact email");
      return;
    }
    toEmail = fallback.email;
    contactId = fallback.id;
  }
  if (!toEmail || !/.+@.+\..+/.test(toEmail)) {
    await stopSequenceById(seq.id, "no valid contact email");
    return;
  }

  const audit = await getLatestAudit(seq.business_id);
  const rendered = renderTemplate(
    seq.template_key as TemplateKey,
    business,
    audit,
  );
  const from = getFromAddress();
  const stepBeingSent = seq.outreach_step + 1;

  // Insert the outreach row up front so we have an id to thread through
  // SendGrid's custom_args (opens + bounce webhook bind back to it).
  const attempt = await recordOutreach({
    business_id: seq.business_id,
    contact_id: contactId,
    channel: "email",
    template_key: seq.template_key,
    subject: rendered.subject,
    body: rendered.body,
    to_email: toEmail,
    from_email: from?.email ?? null,
    provider: "sendgrid",
    status: "queued",
  });

  const result = await sendOutreachEmail({
    to: toEmail,
    subject: rendered.subject,
    body: rendered.body,
    outreachId: attempt.id,
    businessId: seq.business_id,
  });

  if (!result.ok) {
    await db
      .update(outreachAttemptsTable)
      .set({
        status: "failed",
        bounce_reason:
          "skipped" in result && result.skipped
            ? result.reason
            : "error" in result
              ? result.error
              : "unknown error",
      })
      .where(eq(outreachAttemptsTable.id, attempt.id));
    await stopSequenceById(
      seq.id,
      "skipped" in result && result.skipped ? result.reason : "send failed",
    );
    return;
  }

  const sentAt = new Date();
  await db
    .update(outreachAttemptsTable)
    .set({
      status: "sent",
      sent_at: sentAt,
      provider_message_id: result.messageId,
    })
    .where(eq(outreachAttemptsTable.id, attempt.id));

  if (
    business.pipeline_status === "identified" ||
    business.pipeline_status === "audited"
  ) {
    await updatePipelineStatus(seq.business_id, "outreach_sent");
  }

  const next = nextStepAfter(stepBeingSent);
  if (!next) {
    await completeSequence(seq.id, sentAt);
    logger.info(
      { sequence_id: seq.id, business_id: seq.business_id, step: stepBeingSent },
      "[audit-worker] sequence completed",
    );
    return;
  }

  const enrolledAt = seq.enrolled_at instanceof Date
    ? seq.enrolled_at
    : new Date(seq.enrolled_at);
  const nextSendAt = new Date(
    enrolledAt.getTime() + next.day_offset * 24 * 60 * 60 * 1000,
  );
  await advanceSequence(seq.id, {
    outreach_step: stepBeingSent,
    template_key: next.template_key,
    day_offset: next.day_offset,
    next_send_at: nextSendAt,
    last_sent_at: sentAt,
  });
  logger.info(
    {
      sequence_id: seq.id,
      business_id: seq.business_id,
      step: stepBeingSent,
      next_step: next.outreach_step,
      next_send_at: nextSendAt.toISOString(),
    },
    "[audit-worker] sequence advanced",
  );
}

let sequenceLoopStarted = false;
function startSequenceLoop(): void {
  if (sequenceLoopStarted) return;
  sequenceLoopStarted = true;
  const loop = async () => {
    try {
      await tickSequences();
    } catch (err) {
      logger.error({ err }, "[audit-worker] sequence tick error");
    } finally {
      setTimeout(loop, SEQUENCE_TICK_INTERVAL_MS);
    }
  };
  // Small initial delay so we don't fight the bootstrap startup.
  setTimeout(loop, 5_000);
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
  startSequenceLoop();
}

// Exported for the API to trigger a tick immediately after enrollment so
// the first touch fires without waiting on the hourly scheduler.
export async function runSequenceTickNow(): Promise<void> {
  await tickSequences();
}
