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
  leadsTable,
  trackingSessionsTable,
  type InsertTrackingSession,
  type TrackingSession,
} from "@workspace/db";
import { and, asc, desc, eq, gte, isNull, lte, sql, type SQL } from "drizzle-orm";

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

/**
 * All sessions for a given utm_campaign, ordered newest → oldest.
 * Used by GET /api/admin/sessions?utm_campaign=X to power the drill-down
 * expansion in the Campaigns table. Each row includes a lead_count showing
 * how many total leads that visitor has ever generated.
 *
 * Pass the literal string "(none)" to fetch sessions with no campaign tag.
 */
export async function getSessionsByCampaignName(
  campaign: string,
  options: { from?: Date; to?: Date; limit?: number; offset?: number } = {},
): Promise<{
  items: Array<TrackingSession & { lead_count: number }>;
  total: number;
}> {
  const conditions: SQL[] = [
    campaign === "(none)"
      ? isNull(trackingSessionsTable.utm_campaign)
      : eq(trackingSessionsTable.utm_campaign, campaign),
  ];
  if (options.from) {
    conditions.push(gte(trackingSessionsTable.created_at, options.from));
  }
  if (options.to) {
    conditions.push(lte(trackingSessionsTable.created_at, options.to));
  }
  const condition = conditions.length === 1 ? conditions[0] : and(...conditions);

  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;

  const [items, [countRow]] = await Promise.all([
    db
      .select({
        id: trackingSessionsTable.id,
        session_id: trackingSessionsTable.session_id,
        visitor_id: trackingSessionsTable.visitor_id,
        landing_page: trackingSessionsTable.landing_page,
        referrer: trackingSessionsTable.referrer,
        utm_source: trackingSessionsTable.utm_source,
        utm_medium: trackingSessionsTable.utm_medium,
        utm_campaign: trackingSessionsTable.utm_campaign,
        gclid: trackingSessionsTable.gclid,
        fbclid: trackingSessionsTable.fbclid,
        normalized_source: trackingSessionsTable.normalized_source,
        user_agent: trackingSessionsTable.user_agent,
        device_type: trackingSessionsTable.device_type,
        browser: trackingSessionsTable.browser,
        ip_address: trackingSessionsTable.ip_address,
        created_at: trackingSessionsTable.created_at,
        lead_count: sql<number>`(
          SELECT count(*)::int
          FROM ${leadsTable} l
          WHERE l.visitor_id = ${trackingSessionsTable.visitor_id}
        )`,
      })
      .from(trackingSessionsTable)
      .where(condition)
      .orderBy(desc(trackingSessionsTable.created_at))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(trackingSessionsTable)
      .where(condition),
  ]);

  return { items, total: countRow?.count ?? 0 };
}
