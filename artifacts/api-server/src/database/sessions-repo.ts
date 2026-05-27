/**
 * Tracking Sessions Repository
 * =============================
 *
 * Persists one row per visitor session in the `tracking_sessions` table.
 * Used by the /admin dashboard to count sessions, group landing pages,
 * and list recent visitors.
 */

import {
  db,
  trackingSessionsTable,
  type InsertTrackingSession,
  type TrackingSession,
} from "@workspace/db";
import { asc, desc, eq, sql } from "drizzle-orm";

/**
 * Insert a tracking session row. Idempotent on `session_id` — if a session
 * id is already known, do nothing and return null. Frontend fires this
 * once per sessionStorage-keyed session id, but a refresh / extra mount
 * shouldn't create duplicates.
 */
export async function upsertSession(
  input: InsertTrackingSession,
): Promise<TrackingSession | null> {
  const [row] = await db
    .insert(trackingSessionsTable)
    .values(input)
    .onConflictDoNothing({ target: trackingSessionsTable.session_id })
    .returning();
  return row ?? null;
}

export async function getRecentSessions(limit = 50): Promise<TrackingSession[]> {
  return db
    .select()
    .from(trackingSessionsTable)
    .orderBy(desc(trackingSessionsTable.created_at))
    .limit(limit);
}

export async function getSessionCount(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(trackingSessionsTable);
  return row?.count ?? 0;
}

export async function getLandingPageSessionCounts(): Promise<
  Array<{ landing_page: string; sessions: number }>
> {
  const rows = await db
    .select({
      landing_page: sql<string>`coalesce(${trackingSessionsTable.landing_page}, '(unknown)')`,
      sessions: sql<number>`count(*)::int`,
    })
    .from(trackingSessionsTable)
    .groupBy(sql`1`);
  return rows;
}

/**
 * Session counts grouped by utm_source — used to compute conversion rate
 * per traffic source on the admin dashboard.
 */
export async function getSessionsBySource(): Promise<
  Array<{ source: string; sessions: number }>
> {
  return db
    .select({
      source: sql<string>`coalesce(${trackingSessionsTable.utm_source}, 'direct')`,
      sessions: sql<number>`count(*)::int`,
    })
    .from(trackingSessionsTable)
    .groupBy(sql`1`);
}

/**
 * Session counts grouped by utm_campaign — used for the campaign attribution
 * table on the admin dashboard.
 */
export async function getSessionsByCampaign(): Promise<
  Array<{ campaign: string; sessions: number }>
> {
  return db
    .select({
      campaign: sql<string>`coalesce(${trackingSessionsTable.utm_campaign}, '(none)')`,
      sessions: sql<number>`count(*)::int`,
    })
    .from(trackingSessionsTable)
    .groupBy(sql`1`);
}

/**
 * Sessions grouped by (utm_source, utm_medium) — used by the Source
 * Breakdown table on the admin dashboard for canonical attribution buckets.
 */
/**
 * All sessions for a given visitor_id, ordered oldest → newest.
 * Used by GET /api/admin/leads/:id/sessions to show a lead's full
 * visit history before they converted.
 */
export async function getSessionsByVisitorId(
  visitorId: string,
): Promise<TrackingSession[]> {
  return db
    .select()
    .from(trackingSessionsTable)
    .where(eq(trackingSessionsTable.visitor_id, visitorId))
    .orderBy(asc(trackingSessionsTable.created_at));
}

export async function getSourceMediumSessionCounts(): Promise<
  Array<{ source: string | null; medium: string | null; sessions: number }>
> {
  return db
    .select({
      source: trackingSessionsTable.utm_source,
      medium: trackingSessionsTable.utm_medium,
      sessions: sql<number>`count(*)::int`,
    })
    .from(trackingSessionsTable)
    .groupBy(trackingSessionsTable.utm_source, trackingSessionsTable.utm_medium);
}

export async function getSessionCountByNormalizedSource(): Promise<
  Array<{ normalized_source: string | null; sessions: number }>
> {
  return db
    .select({
      normalized_source: trackingSessionsTable.normalized_source,
      sessions: sql<number>`count(*)::int`,
    })
    .from(trackingSessionsTable)
    .groupBy(trackingSessionsTable.normalized_source);
}
