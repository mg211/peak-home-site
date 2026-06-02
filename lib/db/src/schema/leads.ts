/**
 * Leads Table — Lead Capture / Mini-CRM Schema
 * =============================================
 *
 * Every form submission on the marketing site lands here. Each row is a
 * potential customer with full marketing attribution attached so we can
 * answer "which campaign produced this lead?"
 *
 * Columns:
 *   id                — auto-incrementing primary key
 *   name              — visitor name (combined first + last from forms)
 *   phone             — visitor phone number (normalized to E.164 when possible)
 *   email             — optional, only the long contact form collects it
 *   service           — what the visitor is asking about (hvac / electrical / emergency / etc.)
 *   message           — free-text message from the form
 *   page_url          — the page the form was submitted from
 *   utm_source        — paid traffic source (google, facebook, ...)
 *   utm_medium        — channel medium (cpc, organic, email, ...)
 *   utm_campaign      — campaign name
 *   gclid             — Google Ads click id
 *   fbclid            — Facebook/Meta click id
 *   ttclid            — TikTok click id (auto-appended by TikTok Ads)
 *   epik              — Pinterest click id (auto-appended by Pinterest Ads)
 *   channel           — paid channel bucket: meta | pinterest | youtube | tiktok | (null = main site)
 *   event_id          — client-generated dedup UUID (unique per form submission)
 *   normalized_source — canonical attribution bucket (google_cpc, facebook_paid, organic, direct, ...)
 *   raw_payload       — original request body; ensures nothing is lost if schema changes
 *   visitor_id        — UUID identifying the returning visitor (links to tracking_sessions.visitor_id)
 *   session_id        — UUID of the specific session that produced this lead (links to tracking_sessions.session_id)
 *   created_at        — server-side timestamp
 */

import { pgTable, serial, text, timestamp, uuid, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const leadsTable = pgTable("leads", {
  id: serial("id").primaryKey(),
  name: text("name"),
  phone: text("phone"),
  email: text("email"),
  service: text("service"),
  message: text("message"),
  page_url: text("page_url"),
  utm_source: text("utm_source"),
  utm_medium: text("utm_medium"),
  utm_campaign: text("utm_campaign"),
  gclid: text("gclid"),
  fbclid: text("fbclid"),
  ttclid: text("ttclid"),
  epik: text("epik"),
  channel: text("channel"),
  event_id: text("event_id"),
  lead_type: text("lead_type"),
  landing_page: text("landing_page"),
  device_type: text("device_type"),
  normalized_source: text("normalized_source"),
  raw_payload: jsonb("raw_payload"),
  visitor_id: uuid("visitor_id"),
  session_id: uuid("session_id"),
  is_test: boolean("is_test").notNull().default(false),
  created_at: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertLeadSchema = createInsertSchema(leadsTable).omit({
  id: true,
  created_at: true,
});

export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leadsTable.$inferSelect;
