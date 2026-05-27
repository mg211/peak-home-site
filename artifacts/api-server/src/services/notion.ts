/**
 * Notion CRM Forwarding Service
 * ==============================
 *
 * Optionally forwards each new lead into a Notion database so the team
 * can manage follow-ups in Notion like a lightweight CRM.
 *
 * CONFIGURATION:
 *   NOTION_API_KEY      — Internal integration secret (starts with "secret_...")
 *   NOTION_DATABASE_ID  — Target database id (UUID, with or without dashes)
 *
 * If either env var is missing this module logs a one-line "skipped"
 * message and returns cleanly — so the rest of the system keeps working
 * even when Notion isn't wired up.
 *
 * NOTION DATABASE SCHEMA EXPECTED:
 *   Name        (Title)
 *   Phone       (Phone / Text)
 *   Service     (Text / Select)
 *   Lead Source (Text)            ← utm_source
 *   Campaign    (Text)            ← utm_campaign
 *   Created At  (Date)
 *
 * Property names must match exactly — Notion's API matches by name, not id.
 */

import { logger } from "../lib/logger";
import type { Lead } from "@workspace/db";

const NOTION_API_VERSION = "2022-06-28";
const NOTION_PAGES_ENDPOINT = "https://api.notion.com/v1/pages";

interface NotionConfig {
  apiKey: string;
  databaseId: string;
}

/**
 * Read Notion credentials from the environment. Returns null if either
 * is missing, so callers can short-circuit cleanly.
 */
function getNotionConfig(): NotionConfig | null {
  const apiKey = process.env["NOTION_API_KEY"];
  const databaseId = process.env["NOTION_DATABASE_ID"];
  if (!apiKey || !databaseId) {
    return null;
  }
  return { apiKey, databaseId };
}

/**
 * Build the request body for creating a Notion page (row) in the leads
 * database. Each property maps a lead column to a Notion property.
 */
function buildNotionPagePayload(lead: Lead, databaseId: string) {
  return {
    parent: { database_id: databaseId },
    properties: {
      Name: {
        title: [{ text: { content: lead.name ?? "Unknown" } }],
      },
      Phone: {
        rich_text: [{ text: { content: lead.phone ?? "" } }],
      },
      Service: {
        rich_text: [{ text: { content: lead.service ?? "" } }],
      },
      "Lead Source": {
        rich_text: [{ text: { content: lead.utm_source ?? "direct" } }],
      },
      Campaign: {
        rich_text: [{ text: { content: lead.utm_campaign ?? "" } }],
      },
      "Created At": {
        date: { start: lead.created_at.toISOString() },
      },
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
  const config = getNotionConfig();
  if (!config) {
    logger.info({ lead_id: lead.id }, "Notion sync skipped — credentials not configured");
    return;
  }

  try {
    const response = await fetch(NOTION_PAGES_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Notion-Version": NOTION_API_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildNotionPagePayload(lead, config.databaseId)),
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
    logger.error({ err, lead_id: lead.id }, "Notion sync threw an error");
  }
}
