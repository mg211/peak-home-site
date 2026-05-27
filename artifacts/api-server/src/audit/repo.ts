/**
 * Database helpers for the audit subsystem.
 */

import { and, desc, eq, gte, sql } from "drizzle-orm";
import {
  db,
  businessesTable,
  rawSignalsTable,
  auditsTable,
  contactsTable,
  outreachAttemptsTable,
  outreachSequencesTable,
  auditJobsTable,
  type Business,
  type Audit,
  type RawSignal,
  type OutreachAttempt,
  type Contact,
  type OutreachSequence,
} from "@workspace/db";
import type { Vertical } from "./types";
import { SIGNAL_TTL_MS } from "./types";

export async function upsertBusinessFromPlace(input: {
  name: string;
  vertical: Vertical;
  city: string;
  state?: string;
  msa: string | null;
  website_url: string | null;
  phone: string | null;
  gbp_place_id: string;
  rating: number | null;
  review_count: number | null;
  lat: number | null;
  lng: number | null;
}): Promise<Business> {
  const [row] = await db
    .insert(businessesTable)
    .values({
      name: input.name,
      vertical: input.vertical,
      city: input.city,
      state: input.state ?? "GA",
      msa: input.msa,
      website_url: input.website_url,
      phone: input.phone,
      gbp_place_id: input.gbp_place_id,
      rating: input.rating?.toString() ?? null,
      review_count: input.review_count,
      lat: input.lat?.toString() ?? null,
      lng: input.lng?.toString() ?? null,
    })
    .onConflictDoUpdate({
      target: businessesTable.gbp_place_id,
      set: {
        name: input.name,
        website_url: input.website_url,
        phone: input.phone,
        rating: input.rating?.toString() ?? null,
        review_count: input.review_count,
        lat: input.lat?.toString() ?? null,
        lng: input.lng?.toString() ?? null,
        updated_at: new Date(),
      },
    })
    .returning();
  return row!;
}

export async function getBusinessById(id: string): Promise<Business | null> {
  const [row] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, id));
  return row ?? null;
}

export async function listBusinesses(filters: {
  vertical?: Vertical;
  city?: string;
  msa?: string;
  minScore?: number;
  minRating?: number;
  status?: string;
  trackingMissing?: boolean;
  adsDetected?: boolean;
}): Promise<Array<Business & { latest_audit: Audit | null }>> {
  const rows = await db
    .select()
    .from(businessesTable)
    .orderBy(desc(businessesTable.created_at))
    .limit(500);

  const filtered = rows.filter((b) => {
    if (filters.vertical && b.vertical !== filters.vertical) return false;
    if (filters.city && b.city.toLowerCase() !== filters.city.toLowerCase())
      return false;
    if (filters.msa && b.msa !== filters.msa) return false;
    if (filters.status && b.pipeline_status !== filters.status) return false;
    if (
      typeof filters.minRating === "number" &&
      (b.rating == null || Number(b.rating) < filters.minRating)
    ) {
      return false;
    }
    return true;
  });

  const audits = await Promise.all(
    filtered.map((b) => getLatestAudit(b.id)),
  );
  const withAudits = filtered.map((b, i) => ({
    ...b,
    latest_audit: audits[i] ?? null,
  }));

  return withAudits.filter((b) => {
    if (typeof filters.minScore === "number") {
      if (b.latest_audit === null) return false;
      if (b.latest_audit.opportunity_score < filters.minScore) return false;
    }
    const sub = (b.latest_audit?.sub_scores ?? {}) as Record<
      string,
      number | null
    >;
    if (filters.trackingMissing) {
      // tracking sub-score is "opportunity": high = more tags missing
      if (b.latest_audit === null) return false;
      if ((sub["tracking"] ?? 0) < 50) return false;
    }
    if (filters.adsDetected) {
      // paid_search/paid_social opportunity below 50 implies ads are present
      if (b.latest_audit === null) return false;
      const ps = sub["paid_search"];
      const pso = sub["paid_social"];
      if ((ps == null || ps >= 50) && (pso == null || pso >= 50)) return false;
    }
    return true;
  });
}

export async function getLatestAudit(
  businessId: string,
): Promise<Audit | null> {
  const [row] = await db
    .select()
    .from(auditsTable)
    .where(eq(auditsTable.business_id, businessId))
    .orderBy(desc(auditsTable.generated_at))
    .limit(1);
  return row ?? null;
}

export async function getFreshSignal(
  businessId: string,
  source: "google_places" | "wappalyzer" | "psi",
): Promise<RawSignal | null> {
  const ttl = SIGNAL_TTL_MS[source];
  const cutoff = new Date(Date.now() - ttl);
  const [row] = await db
    .select()
    .from(rawSignalsTable)
    .where(
      and(
        eq(rawSignalsTable.business_id, businessId),
        eq(rawSignalsTable.source, source),
        gte(rawSignalsTable.fetched_at, cutoff),
      ),
    )
    .orderBy(desc(rawSignalsTable.fetched_at))
    .limit(1);
  return row ?? null;
}

export async function saveSignal(
  businessId: string,
  source: "google_places" | "wappalyzer" | "psi",
  payload: unknown,
): Promise<void> {
  const ttl = SIGNAL_TTL_MS[source];
  await db.insert(rawSignalsTable).values({
    business_id: businessId,
    source,
    payload: payload as Record<string, unknown>,
    expires_at: new Date(Date.now() + ttl),
  });
}

export async function saveAudit(input: {
  business_id: string;
  opportunity_score: number;
  sub_scores: Record<string, number | null>;
  talking_points: string[];
  incubation_difficulty: "easy" | "medium" | "hard";
}): Promise<Audit> {
  const [row] = await db
    .insert(auditsTable)
    .values({
      business_id: input.business_id,
      opportunity_score: input.opportunity_score,
      sub_scores: input.sub_scores,
      talking_points: input.talking_points,
      incubation_difficulty: input.incubation_difficulty,
    })
    .returning();

  await db
    .update(businessesTable)
    .set({ pipeline_status: "audited", updated_at: new Date() })
    .where(
      and(
        eq(businessesTable.id, input.business_id),
        eq(businessesTable.pipeline_status, "identified"),
      ),
    );
  return row!;
}

export async function enqueueJobs(
  businessId: string,
  sources: string[],
): Promise<void> {
  if (sources.length === 0) return;
  await db.insert(auditJobsTable).values(
    sources.map((source) => ({
      business_id: businessId,
      source,
    })),
  );
}

export async function claimNextJob() {
  const result = await db.execute(sql`
    UPDATE audit_jobs
    SET status = 'running', attempts = attempts + 1
    WHERE id = (
      SELECT id FROM audit_jobs
      WHERE status = 'queued' AND scheduled_for <= NOW()
      ORDER BY scheduled_for ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id, business_id, source, attempts
  `);
  const rows = (result as unknown as { rows?: unknown[] }).rows ??
    (result as unknown as unknown[]);
  const row = (Array.isArray(rows) ? rows[0] : undefined) as
    | {
        id: string;
        business_id: string;
        source: string;
        attempts: number;
      }
    | undefined;
  return row ?? null;
}

export async function completeJob(
  id: string,
  status: "done" | "failed",
  error: string | null = null,
): Promise<void> {
  await db
    .update(auditJobsTable)
    .set({
      status,
      last_error: error,
      completed_at: new Date(),
    })
    .where(eq(auditJobsTable.id, id));
}

/**
 * Re-queue a job after a transient failure with exponential backoff.
 * Backoff: 30s * 2^(attempts-1), capped at 30min. Gives up after 5 attempts.
 */
export async function retryJobWithBackoff(
  id: string,
  attempts: number,
  error: string,
): Promise<boolean> {
  const MAX_ATTEMPTS = 5;
  if (attempts >= MAX_ATTEMPTS) {
    await completeJob(id, "failed", error);
    return false;
  }
  const delayMs = Math.min(
    30_000 * Math.pow(2, attempts - 1),
    30 * 60_000,
  );
  await db
    .update(auditJobsTable)
    .set({
      status: "queued",
      last_error: error,
      scheduled_for: new Date(Date.now() + delayMs),
    })
    .where(eq(auditJobsTable.id, id));
  return true;
}

export async function getJobStatusForBusiness(businessId: string) {
  const rows = await db
    .select()
    .from(auditJobsTable)
    .where(eq(auditJobsTable.business_id, businessId))
    .orderBy(desc(auditJobsTable.scheduled_for))
    .limit(20);
  return rows;
}

export async function getJobCountsByBusiness(businessIds: string[]) {
  if (businessIds.length === 0) return new Map<string, { queued: number; running: number; done: number; failed: number }>();
  const result = await db.execute(sql`
    SELECT business_id, status, COUNT(*) as count
    FROM audit_jobs
    WHERE business_id = ANY(${businessIds})
    GROUP BY business_id, status
  `);
  const rows = (result as unknown as { rows?: unknown[] }).rows ??
    (result as unknown as unknown[]);
  const map = new Map<string, { queued: number; running: number; done: number; failed: number }>();
  for (const r of rows as Array<{ business_id: string; status: string; count: number | string }>) {
    const entry = map.get(r.business_id) ?? { queued: 0, running: 0, done: 0, failed: 0 };
    entry[r.status as keyof typeof entry] = Number(r.count);
    map.set(r.business_id, entry);
  }
  return map;
}

export async function updatePipelineStatus(
  id: string,
  status: string,
): Promise<Business | null> {
  const [row] = await db
    .update(businessesTable)
    .set({ pipeline_status: status, updated_at: new Date() })
    .where(eq(businessesTable.id, id))
    .returning();
  if (row && (status === "closed" || status === "dropped" || status === "replied")) {
    await stopSequencesForBusiness(id, `status:${status}`);
  }
  return row ?? null;
}

export async function recordOutreach(input: {
  business_id: string;
  contact_id: string | null;
  channel: string;
  template_key: string;
  subject?: string | null;
  body: string;
  to_email?: string | null;
  from_email?: string | null;
  provider?: string | null;
  provider_message_id?: string | null;
  status?: string;
  sent_at?: Date | null;
}): Promise<OutreachAttempt> {
  const [row] = await db
    .insert(outreachAttemptsTable)
    .values({
      business_id: input.business_id,
      contact_id: input.contact_id,
      channel: input.channel,
      template_key: input.template_key,
      subject: input.subject ?? null,
      body: input.body,
      to_email: input.to_email ?? null,
      from_email: input.from_email ?? null,
      provider: input.provider ?? null,
      provider_message_id: input.provider_message_id ?? null,
      status: input.status ?? "drafted",
      sent_at: input.sent_at ?? null,
    })
    .returning();
  return row!;
}

export async function markOutreachReplied(
  id: string,
  replyText: string | null = null,
): Promise<OutreachAttempt | null> {
  const [row] = await db
    .update(outreachAttemptsTable)
    .set({
      status: "replied",
      reply_text: replyText,
      reply_at: new Date(),
    })
    .where(eq(outreachAttemptsTable.id, id))
    .returning();
  if (row?.business_id) {
    await stopSequencesForBusiness(row.business_id, "replied");
  }
  return row ?? null;
}

export async function markOutreachOpenedByProviderId(
  providerMessageId: string,
): Promise<OutreachAttempt | null> {
  const [row] = await db
    .update(outreachAttemptsTable)
    .set({
      opens: sql`${outreachAttemptsTable.opens} + 1`,
      last_opened_at: new Date(),
      status: sql`CASE WHEN ${outreachAttemptsTable.status} IN ('sent','delivered') THEN 'opened' ELSE ${outreachAttemptsTable.status} END`,
    })
    .where(eq(outreachAttemptsTable.provider_message_id, providerMessageId))
    .returning();
  return row ?? null;
}

export async function markOutreachOpenedById(
  id: string,
): Promise<OutreachAttempt | null> {
  const [row] = await db
    .update(outreachAttemptsTable)
    .set({
      opens: sql`${outreachAttemptsTable.opens} + 1`,
      last_opened_at: new Date(),
      status: sql`CASE WHEN ${outreachAttemptsTable.status} IN ('sent','delivered') THEN 'opened' ELSE ${outreachAttemptsTable.status} END`,
    })
    .where(eq(outreachAttemptsTable.id, id))
    .returning();
  return row ?? null;
}

export async function markOutreachDeliveredById(
  id: string,
): Promise<OutreachAttempt | null> {
  const [row] = await db
    .update(outreachAttemptsTable)
    .set({
      status: sql`CASE WHEN ${outreachAttemptsTable.status} = 'sent' THEN 'delivered' ELSE ${outreachAttemptsTable.status} END`,
    })
    .where(eq(outreachAttemptsTable.id, id))
    .returning();
  return row ?? null;
}

export async function markOutreachBouncedById(
  id: string,
  reason: string,
): Promise<OutreachAttempt | null> {
  const [row] = await db
    .update(outreachAttemptsTable)
    .set({
      status: "bounced",
      bounced_at: new Date(),
      bounce_reason: reason,
    })
    .where(eq(outreachAttemptsTable.id, id))
    .returning();
  if (row?.contact_id) {
    await db
      .update(contactsTable)
      .set({ email_valid: false })
      .where(eq(contactsTable.id, row.contact_id));
  } else if (row?.to_email) {
    // Mark every contact on this business whose email matches as invalid
    await db
      .update(contactsTable)
      .set({ email_valid: false })
      .where(
        and(
          eq(contactsTable.business_id, row.business_id),
          eq(contactsTable.email, row.to_email),
        ),
      );
  }
  if (row?.business_id) {
    await stopSequencesForBusiness(row.business_id, "bounced");
  }
  return row ?? null;
}

// ─── Sequence enrollment helpers ─────────────────────────────────────────

export async function getActiveSequenceForBusiness(
  businessId: string,
): Promise<OutreachSequence | null> {
  const [row] = await db
    .select()
    .from(outreachSequencesTable)
    .where(
      and(
        eq(outreachSequencesTable.business_id, businessId),
        eq(outreachSequencesTable.status, "active"),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function listSequencesForBusiness(
  businessId: string,
): Promise<OutreachSequence[]> {
  return await db
    .select()
    .from(outreachSequencesTable)
    .where(eq(outreachSequencesTable.business_id, businessId))
    .orderBy(desc(outreachSequencesTable.enrolled_at));
}

export async function createSequenceEnrollment(input: {
  business_id: string;
  contact_id: string | null;
  to_email: string | null;
  template_key: string;
  day_offset: number;
  next_send_at: Date;
}): Promise<OutreachSequence> {
  const [row] = await db
    .insert(outreachSequencesTable)
    .values({
      business_id: input.business_id,
      contact_id: input.contact_id,
      to_email: input.to_email,
      template_key: input.template_key,
      day_offset: input.day_offset,
      outreach_step: 0,
      status: "active",
      next_send_at: input.next_send_at,
    })
    .returning();
  return row!;
}

export async function advanceSequence(
  id: string,
  patch: {
    outreach_step: number;
    template_key: string;
    day_offset: number;
    next_send_at: Date;
    last_sent_at: Date;
  },
): Promise<void> {
  await db
    .update(outreachSequencesTable)
    .set({ ...patch, updated_at: new Date() })
    .where(eq(outreachSequencesTable.id, id));
}

export async function completeSequence(
  id: string,
  lastSentAt: Date,
): Promise<void> {
  await db
    .update(outreachSequencesTable)
    .set({
      status: "completed",
      last_sent_at: lastSentAt,
      updated_at: new Date(),
    })
    .where(eq(outreachSequencesTable.id, id));
}

export async function stopSequenceById(
  id: string,
  reason: string,
): Promise<void> {
  await db
    .update(outreachSequencesTable)
    .set({
      status: "stopped",
      stopped_reason: reason,
      updated_at: new Date(),
    })
    .where(
      and(
        eq(outreachSequencesTable.id, id),
        eq(outreachSequencesTable.status, "active"),
      ),
    );
}

export async function stopSequencesForBusiness(
  businessId: string,
  reason: string,
): Promise<number> {
  const rows = await db
    .update(outreachSequencesTable)
    .set({
      status: "stopped",
      stopped_reason: reason,
      updated_at: new Date(),
    })
    .where(
      and(
        eq(outreachSequencesTable.business_id, businessId),
        eq(outreachSequencesTable.status, "active"),
      ),
    )
    .returning({ id: outreachSequencesTable.id });
  return rows.length;
}

/**
 * Atomically lease up to `limit` due active enrollments by pushing
 * their `next_send_at` an hour into the future. SKIP LOCKED + the
 * `next_send_at <= NOW()` predicate prevents the same row from being
 * leased twice by concurrent ticks (inline post-enrollment tick + the
 * scheduled hourly tick + any future multi-instance deploy).
 *
 * If processing succeeds the row is advanced/completed normally; if it
 * crashes mid-flight, the bumped next_send_at acts as a retry lease so
 * the next tick will re-pick it up after the lease expires.
 */
export async function claimDueSequences(
  limit = 25,
): Promise<OutreachSequence[]> {
  const result = await db.execute(sql`
    UPDATE outreach_sequences
    SET next_send_at = NOW() + INTERVAL '1 hour',
        updated_at   = NOW()
    WHERE id IN (
      SELECT id FROM outreach_sequences
      WHERE status = 'active' AND next_send_at <= NOW()
      ORDER BY next_send_at ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING *
  `);
  const rows = (result as unknown as { rows?: unknown[] }).rows ??
    (result as unknown as unknown[]);
  return (Array.isArray(rows) ? rows : []) as OutreachSequence[];
}

export async function getOutreachById(
  id: string,
): Promise<OutreachAttempt | null> {
  const [row] = await db
    .select()
    .from(outreachAttemptsTable)
    .where(eq(outreachAttemptsTable.id, id));
  return row ?? null;
}

/**
 * Find an outreach attempt that a reply email is responding to.
 *
 * Match precedence (highest signal first):
 *   1. In-Reply-To / References headers contain our provider_message_id
 *      (SendGrid stamps each send with its X-Message-Id; recipient mail
 *      clients echo this in In-Reply-To when replying).
 *   2. The sender's address (the "from" of the reply) matches the to_email
 *      we sent to. We prefer the most recent non-replied attempt.
 */
export async function findOutreachForReply(input: {
  fromEmail: string | null;
  inReplyToIds: string[]; // bare ids, no angle brackets
}): Promise<OutreachAttempt | null> {
  // 1. Match by provider message id (most reliable)
  for (const mid of input.inReplyToIds) {
    if (!mid) continue;
    const [row] = await db
      .select()
      .from(outreachAttemptsTable)
      .where(eq(outreachAttemptsTable.provider_message_id, mid))
      .limit(1);
    if (row) return row;
  }

  // 2. Fallback: most recent sent outreach to this address
  if (input.fromEmail) {
    const [row] = await db
      .select()
      .from(outreachAttemptsTable)
      .where(eq(outreachAttemptsTable.to_email, input.fromEmail))
      .orderBy(desc(outreachAttemptsTable.created_at))
      .limit(1);
    if (row) return row;
  }

  return null;
}

export async function listOutreach(businessId: string): Promise<OutreachAttempt[]> {
  return await db
    .select()
    .from(outreachAttemptsTable)
    .where(eq(outreachAttemptsTable.business_id, businessId))
    .orderBy(desc(outreachAttemptsTable.created_at));
}

export async function listContacts(businessId: string): Promise<Contact[]> {
  return await db
    .select()
    .from(contactsTable)
    .where(eq(contactsTable.business_id, businessId));
}
