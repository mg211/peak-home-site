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
import { desc } from "drizzle-orm";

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
 * Fetch every lead, newest first. Used by the admin dashboard.
 *
 * NOTE: This intentionally returns everything for the dashboard's simple
 * table view. Pagination is a planned follow-up if the table grows large.
 */
export async function getAllLeads(): Promise<Lead[]> {
  return db.select().from(leadsTable).orderBy(desc(leadsTable.created_at));
}
