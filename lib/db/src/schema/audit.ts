/**
 * Audit & Lead Incubation Schema
 * ===============================
 *
 * Tables backing the admin-only audit dashboard ("Zillow for local marketing
 * visibility"). Each row in `businesses` is a Metro Atlanta / Augusta home
 * service SMB pulled from Google Places; `audits` holds the scored result;
 * `raw_signals` caches every external API response so we never re-fetch
 * within the TTL; `audit_jobs` is a simple Postgres-backed worker queue.
 */

import {
  pgTable,
  uuid,
  text,
  timestamp,
  jsonb,
  integer,
  numeric,
  boolean,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const businessesTable = pgTable(
  "businesses",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    name: text("name").notNull(),
    vertical: text("vertical").notNull(), // hvac | roofing | electrical | plumbing | pest
    city: text("city").notNull(),
    state: text("state").notNull().default("GA"),
    msa: text("msa"), // metro_atlanta | augusta
    website_url: text("website_url"),
    phone: text("phone"),
    gbp_place_id: text("gbp_place_id").notNull().unique(),
    rating: numeric("rating"),
    review_count: integer("review_count"),
    lat: numeric("lat"),
    lng: numeric("lng"),
    pipeline_status: text("pipeline_status").notNull().default("identified"),
    notes: text("notes"),
    is_test: boolean("is_test").notNull().default(false),
    created_at: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updated_at: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("businesses_vertical_msa_idx").on(t.vertical, t.msa),
    index("businesses_pipeline_status_idx").on(t.pipeline_status),
  ],
);

export const rawSignalsTable = pgTable(
  "raw_signals",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    business_id: uuid("business_id")
      .notNull()
      .references(() => businessesTable.id, { onDelete: "cascade" }),
    source: text("source").notNull(), // google_places | wappalyzer | psi
    payload: jsonb("payload").notNull(),
    fetched_at: timestamp("fetched_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expires_at: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => [
    index("raw_signals_lookup_idx").on(
      t.business_id,
      t.source,
      t.fetched_at,
    ),
  ],
);

export const auditsTable = pgTable(
  "audits",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    business_id: uuid("business_id")
      .notNull()
      .references(() => businessesTable.id, { onDelete: "cascade" }),
    opportunity_score: integer("opportunity_score").notNull(),
    sub_scores: jsonb("sub_scores").notNull(), // {visibility, conversion, paid_social, paid_search, tracking, reputation}
    talking_points: jsonb("talking_points").notNull(), // string[]
    incubation_difficulty: text("incubation_difficulty"), // easy | medium | hard
    generated_at: timestamp("generated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("audits_business_idx").on(t.business_id, t.generated_at),
    index("audits_score_idx").on(t.opportunity_score),
  ],
);

export const contactsTable = pgTable("contacts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  business_id: uuid("business_id")
    .notNull()
    .references(() => businessesTable.id, { onDelete: "cascade" }),
  first_name: text("first_name"),
  last_name: text("last_name"),
  role: text("role"),
  email: text("email"),
  phone: text("phone"),
  source: text("source"), // gbp | website | manual
  email_valid: boolean("email_valid").notNull().default(true),
  verified_at: timestamp("verified_at", { withTimezone: true }),
  is_test: boolean("is_test").notNull().default(false),
});

export const outreachAttemptsTable = pgTable(
  "outreach_attempts",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    business_id: uuid("business_id")
      .notNull()
      .references(() => businessesTable.id, { onDelete: "cascade" }),
    contact_id: uuid("contact_id").references(() => contactsTable.id, {
      onDelete: "set null",
    }),
    channel: text("channel"), // email | sms | fb_dm | linkedin
    template_key: text("template_key"),
    subject: text("subject"),
    body: text("body"),
    to_email: text("to_email"),
    from_email: text("from_email"),
    provider: text("provider"), // sendgrid | null (manual)
    provider_message_id: text("provider_message_id"),
    status: text("status").notNull().default("drafted"),
    sent_at: timestamp("sent_at", { withTimezone: true }),
    opens: integer("opens").notNull().default(0),
    last_opened_at: timestamp("last_opened_at", { withTimezone: true }),
    bounced_at: timestamp("bounced_at", { withTimezone: true }),
    bounce_reason: text("bounce_reason"),
    reply_text: text("reply_text"),
    reply_at: timestamp("reply_at", { withTimezone: true }),
    created_at: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("outreach_provider_msg_id_idx").on(t.provider_message_id),
  ],
);

export const outreachSequencesTable = pgTable(
  "outreach_sequences",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    business_id: uuid("business_id")
      .notNull()
      .references(() => businessesTable.id, { onDelete: "cascade" }),
    contact_id: uuid("contact_id").references(() => contactsTable.id, {
      onDelete: "set null",
    }),
    to_email: text("to_email"),
    // The template that will be sent on the next step.
    template_key: text("template_key").notNull(),
    // Days from enrollment when the next step is scheduled to send.
    day_offset: integer("day_offset").notNull().default(0),
    // Number of touches already sent (0 = nothing sent yet).
    outreach_step: integer("outreach_step").notNull().default(0),
    // active | stopped | completed
    status: text("status").notNull().default("active"),
    stopped_reason: text("stopped_reason"),
    enrolled_at: timestamp("enrolled_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    next_send_at: timestamp("next_send_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    last_sent_at: timestamp("last_sent_at", { withTimezone: true }),
    updated_at: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("outreach_sequences_due_idx").on(t.status, t.next_send_at),
    index("outreach_sequences_business_idx").on(t.business_id),
  ],
);

export const auditJobsTable = pgTable(
  "audit_jobs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    business_id: uuid("business_id")
      .notNull()
      .references(() => businessesTable.id, { onDelete: "cascade" }),
    source: text("source").notNull(), // psi | wappalyzer | google_places | score
    status: text("status").notNull().default("queued"), // queued | running | done | failed
    attempts: integer("attempts").notNull().default(0),
    last_error: text("last_error"),
    scheduled_for: timestamp("scheduled_for", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completed_at: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [index("audit_jobs_status_scheduled_idx").on(t.status, t.scheduled_for)],
);

export type Business = typeof businessesTable.$inferSelect;
export type InsertBusiness = typeof businessesTable.$inferInsert;
export type RawSignal = typeof rawSignalsTable.$inferSelect;
export type Audit = typeof auditsTable.$inferSelect;
export type InsertAudit = typeof auditsTable.$inferInsert;
export type Contact = typeof contactsTable.$inferSelect;
export type OutreachAttempt = typeof outreachAttemptsTable.$inferSelect;
export type AuditJob = typeof auditJobsTable.$inferSelect;
export type OutreachSequence = typeof outreachSequencesTable.$inferSelect;
export type InsertOutreachSequence = typeof outreachSequencesTable.$inferInsert;
