/**
 * Notion sync — push a business + latest audit to the audit Notion DB
 * whenever the pipeline status hits "discovery_booked".
 *
 * Reuses the existing ReplitConnectors Notion proxy (no API key needed).
 * The target database id is read from NOTION_AUDIT_DB_ID. If unset, this
 * module logs and no-ops so the rest of the flow keeps working.
 */

import { ReplitConnectors } from "@replit/connectors-sdk";
import { logger } from "../lib/logger";
import type { Audit, Business } from "@workspace/db";

const connectors = new ReplitConnectors();

function richText(value: string | null | undefined) {
  return {
    rich_text: value ? [{ text: { content: value.slice(0, 1900) } }] : [],
  };
}
function selectOrNull(value: string | null | undefined) {
  return value ? { select: { name: value } } : { select: null };
}

export async function syncBusinessToNotion(
  business: Business,
  audit: Audit | null,
): Promise<void> {
  const databaseId = process.env["NOTION_AUDIT_DB_ID"];
  if (!databaseId) {
    logger.info(
      { business_id: business.id },
      "[NotionAudit] NOTION_AUDIT_DB_ID not set — skipping",
    );
    return;
  }

  try {
    const talkingPoints = ((audit?.talking_points as string[] | null) ?? []).join(
      "\n• ",
    );
    const subScores =
      (audit?.sub_scores as Record<string, number | null> | null) ?? {};
    const summary = Object.entries(subScores)
      .map(([k, v]) => `${k}: ${v ?? "—"}`)
      .join(" | ");

    const response = await connectors.proxy("notion", "/v1/pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: {
          Name: { title: [{ text: { content: business.name } }] },
          Vertical: selectOrNull(business.vertical),
          City: richText(business.city),
          Website: { url: business.website_url ?? null },
          Phone: { phone_number: business.phone ?? null },
          Status: selectOrNull(business.pipeline_status),
          OpportunityScore: { number: audit?.opportunity_score ?? null },
          Difficulty: selectOrNull(audit?.incubation_difficulty ?? null),
          SubScores: richText(summary),
          TalkingPoints: richText(talkingPoints ? `• ${talkingPoints}` : null),
        },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        { business_id: business.id, status: response.status, body: text },
        "[NotionAudit] sync failed",
      );
      return;
    }
    logger.info({ business_id: business.id }, "[NotionAudit] synced");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("connector") || message.includes("identity")) {
      logger.info(
        { business_id: business.id, err: message },
        "[NotionAudit] connector unavailable — skipping",
      );
      return;
    }
    logger.error({ err, business_id: business.id }, "[NotionAudit] threw");
  }
}
