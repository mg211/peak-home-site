/**
 * Notion CRM Forwarding Service
 * ==============================
 *
 * Forwards each new lead into the "Rapid Response Leads" Notion database
 * via the Replit Notion connector. Auth headers (and the Notion-Version
 * header) are injected automatically by the connector proxy — no API key
 * is read from env vars.
 *
 * CONFIGURATION:
 *   NOTION_LEADS_DATABASE_ID — UUID of the target database. Created and
 *                              printed by `scripts/bootstrap-notion-db.mjs`.
 *
 * If the database id is missing, or the Notion connector isn't reachable,
 * this module logs a one-line "skipped" message and returns cleanly so the
 * rest of the system keeps working.
 *
 * The Notion database schema is defined in `notion-schema.ts` and shared
 * with the bootstrap script — so the columns the script creates and the
 * columns this writer expects can never drift apart.
 */

import { ReplitConnectors } from "@replit/connectors-sdk";
import { logger } from "../lib/logger";
import type { Lead } from "@workspace/db";
import { LEAD_PROP } from "./notion-schema.js";

const connectors = new ReplitConnectors();

function richText(value: string | null | undefined) {
  return { rich_text: value ? [{ text: { content: value } }] : [] };
}

function selectOrNull(value: string | null | undefined) {
  return value ? { select: { name: value } } : { select: null };
}

/**
 * Build the Notion `properties` payload for a single lead row.
 */
function buildProperties(lead: Lead) {
  return {
    [LEAD_PROP.name]: {
      title: [{ text: { content: lead.name ?? "Unknown" } }],
    },
    [LEAD_PROP.phone]: { phone_number: lead.phone ?? null },
    [LEAD_PROP.email]: { email: lead.email ?? null },
    [LEAD_PROP.service]: selectOrNull(lead.service),
    [LEAD_PROP.message]: richText(lead.message),
    [LEAD_PROP.pageUrl]: { url: lead.page_url ?? null },
    [LEAD_PROP.utmSource]: selectOrNull(lead.utm_source),
    [LEAD_PROP.utmMedium]: selectOrNull(lead.utm_medium),
    [LEAD_PROP.utmCampaign]: richText(lead.utm_campaign),
    [LEAD_PROP.gclid]: richText(lead.gclid),
    [LEAD_PROP.fbclid]: richText(lead.fbclid),
    [LEAD_PROP.leadType]: selectOrNull(lead.lead_type),
    [LEAD_PROP.landingPage]: { url: lead.landing_page ?? null },
    [LEAD_PROP.createdAt]: {
      date: { start: lead.created_at.toISOString() },
    },
  };
}

/**
 * Forward a lead into the configured Notion database.
 *
 * Fire-and-forget: callers should `void sendLeadToNotion(lead)` so the
 * HTTP response to the visitor isn't blocked on Notion's API. All errors
 * are logged, never thrown.
 */
export async function sendLeadToNotion(lead: Lead): Promise<void> {
  const databaseId = process.env["NOTION_LEADS_DATABASE_ID"];
  if (!databaseId) {
    logger.info(
      { lead_id: lead.id },
      "Notion sync skipped — NOTION_LEADS_DATABASE_ID not set"
    );
    return;
  }

  try {
    const response = await connectors.proxy("notion", "/v1/pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: buildProperties(lead),
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        { lead_id: lead.id, status: response.status, body: text },
        "Notion sync failed"
      );
      return;
    }

    logger.info({ lead_id: lead.id }, "Notion sync succeeded");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("connector") || message.includes("identity")) {
      logger.info(
        { lead_id: lead.id, err: message },
        "Notion sync skipped — connector not available"
      );
      return;
    }
    logger.error({ err, lead_id: lead.id }, "Notion sync threw an error");
  }
}
