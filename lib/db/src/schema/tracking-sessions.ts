/**
 * Tracking Sessions Table
 * ========================
 *
 * One row per visitor session, captured on first page load by the frontend.
 * Used by the /admin dashboard to power Recent Sessions, Landing Page
 * Performance (sessions denominator), and overall traffic counts.
 *
 * Distinct from the `sessions` table — that one stores Replit Auth cookies.
 */

import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const trackingSessionsTable = pgTable("tracking_sessions", {
  id: serial("id").primaryKey(),
  session_id: text("session_id").notNull().unique(),
  landing_page: text("landing_page"),
  referrer: text("referrer"),
  utm_source: text("utm_source"),
  utm_medium: text("utm_medium"),
  utm_campaign: text("utm_campaign"),
  gclid: text("gclid"),
  fbclid: text("fbclid"),
  user_agent: text("user_agent"),
  device_type: text("device_type"),
  created_at: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type TrackingSession = typeof trackingSessionsTable.$inferSelect;
export type InsertTrackingSession = typeof trackingSessionsTable.$inferInsert;
