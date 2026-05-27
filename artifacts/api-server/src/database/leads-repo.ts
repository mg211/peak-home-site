/**
 * Leads Repository
 * =================
 *
 * Thin data-access layer between the API routes and the Postgres `leads`
 * table defined in `@workspace/db`. Keeping all SQL/Drizzle calls in one
 * place makes the route handlers easier to read and the storage layer
 * easy to swap or test.
 */

import { db, leadsTable, type InsertLead, type Lead } from "@workspace/db";
import { desc, eq, sql } from "drizzle-orm";

export async function getLeadCountByNormalizedSource(): Promise<
  Array<{ normalized_source: string | null; leads: number }>
> {
  return db
    .select({
      normalized_source: leadsTable.normalized_source,
      leads: sql<number>`count(*)::int`,
    })
    .from(leadsTable)
    .groupBy(leadsTable.normalized_source);
}

export async function getLeadById(id: number): Promise<Lead | null> {
  const [row] = await db
    .select()
    .from(leadsTable)
    .where(eq(leadsTable.id, id));
  return row ?? null;
}

/**
 * Insert a new lead row. Returns the persisted row (including the assigned
 * id and server-side `created_at` timestamp) so callers can log it and
 * forward it to downstream systems (Notion, etc.).
 */
export async function insertLead(input: InsertLead): Promise<Lead> {
  const [row] = await db.insert(leadsTable).values(input).returning();
  if (!row) {
    throw new Error("Insert returned no row");
  }
  return row;
}

/**
 * Fetch every lead, newest first. Used by the legacy admin table view.
 */
export async function getAllLeads(): Promise<Lead[]> {
  return db.select().from(leadsTable).orderBy(desc(leadsTable.created_at));
}

export async function getRecentLeads(limit = 25): Promise<Lead[]> {
  return db
    .select()
    .from(leadsTable)
    .orderBy(desc(leadsTable.created_at))
    .limit(limit);
}

export async function getLeadCount(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(leadsTable);
  return row?.count ?? 0;
}

export async function getLeadCountByType(type: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(leadsTable)
    .where(eq(leadsTable.lead_type, type));
  return row?.count ?? 0;
}

/**
 * Lead counts grouped by campaign, with form-submit / phone / emergency
 * breakdown, sorted by total descending.
 */
export async function getCampaignBreakdown(): Promise<
  Array<{
    campaign: string;
    total: number;
    form_submits: number;
    phone_clicks: number;
    emergency_clicks: number;
  }>
> {
  return db
    .select({
      campaign: sql<string>`coalesce(${leadsTable.utm_campaign}, '(none)')`,
      total: sql<number>`count(*)::int`,
      form_submits: sql<number>`count(*) filter (where ${leadsTable.lead_type} = 'form_submit')::int`,
      phone_clicks: sql<number>`count(*) filter (where ${leadsTable.lead_type} = 'phone_click')::int`,
      emergency_clicks: sql<number>`count(*) filter (where ${leadsTable.lead_type} = 'emergency_click')::int`,
    })
    .from(leadsTable)
    .groupBy(sql`1`)
    .orderBy(sql`count(*) desc`);
}

/**
 * Lead counts grouped by landing_page. Joined with session counts in the
 * route handler to produce a conversion rate.
 */
export async function getLeadsByLandingPage(): Promise<
  Array<{ landing_page: string; leads: number }>
> {
  return db
    .select({
      landing_page: sql<string>`coalesce(${leadsTable.landing_page}, '(unknown)')`,
      leads: sql<number>`count(*)::int`,
    })
    .from(leadsTable)
    .groupBy(sql`1`);
}

/**
 * Leads grouped by utm_source — used for the source-breakdown bar chart.
 */
export async function getLeadsBySource(): Promise<
  Array<{ source: string; leads: number }>
> {
  return db
    .select({
      source: sql<string>`coalesce(${leadsTable.utm_source}, 'direct')`,
      leads: sql<number>`count(*)::int`,
    })
    .from(leadsTable)
    .groupBy(sql`1`)
    .orderBy(sql`count(*) desc`);
}

/**
 * Leads grouped by (utm_source, utm_medium) — used by the Source Breakdown
 * table on the admin dashboard, which buckets these pairs into canonical
 * attribution rows (google/cpc, facebook, direct, organic, referral).
 */
export async function getSourceMediumLeadCounts(): Promise<
  Array<{ source: string | null; medium: string | null; leads: number }>
> {
  return db
    .select({
      source: leadsTable.utm_source,
      medium: leadsTable.utm_medium,
      leads: sql<number>`count(*)::int`,
    })
    .from(leadsTable)
    .groupBy(leadsTable.utm_source, leadsTable.utm_medium);
}

/**
 * Single top-campaign convenience for the overview cards.
 */
export async function getTopCampaign(): Promise<string | null> {
  const [row] = await db
    .select({
      campaign: sql<string>`coalesce(${leadsTable.utm_campaign}, '(none)')`,
    })
    .from(leadsTable)
    .groupBy(sql`1`)
    .orderBy(sql`count(*) desc`)
    .limit(1);
  return row?.campaign ?? null;
}

export async function getTopLandingPage(): Promise<string | null> {
  const [row] = await db
    .select({
      landing_page: sql<string>`coalesce(${leadsTable.landing_page}, '(unknown)')`,
    })
    .from(leadsTable)
    .groupBy(sql`1`)
    .orderBy(sql`count(*) desc`)
    .limit(1);
  return row?.landing_page ?? null;
}
