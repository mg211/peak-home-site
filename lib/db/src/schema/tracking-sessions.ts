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

import { pgTable, text, timestamp, uuid, index } from "drizzle-orm/pg-core";

export const trackingSessionsTable = pgTable(
  "tracking_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    session_id: uuid("session_id").notNull().unique(),
    visitor_id: uuid("visitor_id"),
    landing_page: text("landing_page"),
    referrer: text("referrer"),
    utm_source: text("utm_source"),
    utm_medium: text("utm_medium"),
    utm_campaign: text("utm_campaign"),
    gclid: text("gclid"),
    fbclid: text("fbclid"),
    normalized_source: text("normalized_source"),
    user_agent: text("user_agent"),
    device_type: text("device_type"),
    browser: text("browser"),
    ip_address: text("ip_address"),
    created_at: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("tracking_sessions_session_id_idx").on(t.session_id),
    index("tracking_sessions_visitor_id_idx").on(t.visitor_id),
    index("tracking_sessions_utm_source_idx").on(t.utm_source),
    index("tracking_sessions_created_at_idx").on(t.created_at),
  ],
);

export type TrackingSession = typeof trackingSessionsTable.$inferSelect;
export type InsertTrackingSession = typeof trackingSessionsTable.$inferInsert;
