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
import { desc, sql } from "drizzle-orm";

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
