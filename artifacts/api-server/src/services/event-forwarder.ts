/**
 * Event Forwarder — Pluggable Platform Fan-Out
 * =============================================
 *
 * Central hub for forwarding lead events to external platforms. Each platform
 * is a separate async sub-forwarder; failures are isolated so one platform
 * failing does not affect others. All results are logged.
 *
 * Platforms:
 *   GA4          — Google Analytics 4 Measurement Protocol (existing)
 *   Meta CAPI    — Meta Conversions API (stub, activates via META_CAPI_TOKEN + META_PIXEL_ID)
 *   TikTok       — TikTok Events API (stub, activates via TIKTOK_ACCESS_TOKEN + TIKTOK_PIXEL_ID)
 *   CallRail     — CallRail REST API (stub, activates via CALLRAIL_ACCOUNT_ID + CALLRAIL_API_KEY)
 *   ServiceTitan — ServiceTitan CRM (stub, activates via SERVICETITAN_CLIENT_ID + _CLIENT_SECRET + _TENANT_ID)
 *
 * Adding a new platform: add a sub-forwarder function and call it inside
 * forwardLeadEvent. No other code changes needed.
 */

import { createHash } from "node:crypto";
import { logger } from "../lib/logger";
import type { Lead } from "@workspace/db";
import {
  forwardLeadToGA4,
  forwardPhoneClickToGA4,
} from "../tracking/ga4-measurement-protocol";
import { normalizePhone } from "../lib/normalize-phone";
import { notifyTeam } from "./notifications";

export type LeadEventType =
  | "form_submit"
  | "phone_click"
  | "emergency_click"
  | "phone_call";

// ─── Hashing helpers (Meta / TikTok require SHA-256 of PII) ────────────────

function sha256(value: string): string {
  return createHash("sha256").update(value.toLowerCase().trim()).digest("hex");
}

function hashEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  return sha256(email);
}

function hashPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const normalized = normalizePhone(phone) ?? phone;
  return sha256(normalized.replace(/\D/g, ""));
}

// ─── GA4 sub-forwarder ──────────────────────────────────────────────────────

async function forwardToGA4(lead: Lead, eventType: LeadEventType): Promise<void> {
  try {
    const sessionId = lead.session_id ?? "unknown";
    if (eventType === "phone_click" || eventType === "emergency_click" || eventType === "phone_call") {
      await forwardPhoneClickToGA4({
        sessionId,
        source: lead.message ?? eventType,
      });
    } else {
      await forwardLeadToGA4({
        sessionId,
        value: 150,
        currency: "USD",
        serviceType: lead.service ?? undefined,
      });
    }
    logger.info({ lead_id: lead.id, platform: "ga4" }, "[GA4] Event forwarded");
  } catch (err) {
    logger.error({ err, lead_id: lead.id, platform: "ga4" }, "[GA4] Forward failed");
  }
}

// ─── Meta CAPI sub-forwarder ────────────────────────────────────────────────

async function forwardToMetaCAPI(lead: Lead, eventType: LeadEventType): Promise<void> {
  const token = process.env["META_CAPI_TOKEN"];
  const pixelId = process.env["META_PIXEL_ID"];

  if (!token || !pixelId) {
    logger.info({ lead_id: lead.id }, "[Meta CAPI] token not configured — skipping");
    return;
  }

  try {
    const eventTime = Math.floor(lead.created_at.getTime() / 1000);
    const payload = {
      data: [
        {
          event_name: "Lead",
          event_time: eventTime,
          event_id: `lead_${lead.id}`,
          action_source: "website",
          user_data: {
            em: hashEmail(lead.email) ? [hashEmail(lead.email)] : undefined,
            ph: hashPhone(lead.phone) ? [hashPhone(lead.phone)] : undefined,
          },
          custom_data: {
            lead_type: eventType,
            service: lead.service ?? undefined,
            source: lead.normalized_source ?? undefined,
          },
        },
      ],
    };

    const url = `https://graph.facebook.com/v19.0/${pixelId}/events?access_token=${token}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        { lead_id: lead.id, status: response.status, body: text },
        "[Meta CAPI] API error"
      );
      return;
    }

    logger.info({ lead_id: lead.id, platform: "meta_capi" }, "[Meta CAPI] Event forwarded");
  } catch (err) {
    logger.error({ err, lead_id: lead.id }, "[Meta CAPI] Forward failed");
  }
}

// ─── TikTok Events API sub-forwarder ────────────────────────────────────────

async function forwardToTikTok(lead: Lead, eventType: LeadEventType): Promise<void> {
  const accessToken = process.env["TIKTOK_ACCESS_TOKEN"];
  const pixelId = process.env["TIKTOK_PIXEL_ID"];

  if (!accessToken || !pixelId) {
    logger.info({ lead_id: lead.id }, "[TikTok] token not configured — skipping");
    return;
  }

  try {
    const tiktokEventName = eventType === "form_submit" ? "SubmitForm" : "Contact";
    const eventTime = Math.floor(lead.created_at.getTime() / 1000);

    const payload = {
      pixel_code: pixelId,
      event: tiktokEventName,
      event_id: `lead_${lead.id}`,
      timestamp: new Date(lead.created_at).toISOString(),
      context: {
        user: {
          email: hashEmail(lead.email) ?? undefined,
          phone_number: hashPhone(lead.phone) ?? undefined,
        },
        page: {
          url: lead.page_url ?? undefined,
        },
      },
      properties: {
        content_type: lead.service ?? eventType,
        event_time: eventTime,
      },
    };

    const response = await fetch(
      "https://business-api.tiktok.com/open_api/v1.3/event/track/",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Access-Token": accessToken,
        },
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        { lead_id: lead.id, status: response.status, body: text },
        "[TikTok] API error"
      );
      return;
    }

    logger.info({ lead_id: lead.id, platform: "tiktok" }, "[TikTok] Event forwarded");
  } catch (err) {
    logger.error({ err, lead_id: lead.id }, "[TikTok] Forward failed");
  }
}

// ─── CallRail sub-forwarder ─────────────────────────────────────────────────

async function forwardToCallRail(lead: Lead, eventType: LeadEventType): Promise<void> {
  const accountId = process.env["CALLRAIL_ACCOUNT_ID"];
  const apiKey = process.env["CALLRAIL_API_KEY"];

  if (!accountId || !apiKey) {
    logger.info({ lead_id: lead.id }, "[CallRail] token not configured — skipping");
    return;
  }

  if (eventType !== "phone_click" && eventType !== "emergency_click" && eventType !== "phone_call") {
    return;
  }

  try {
    const phone = normalizePhone(lead.phone) ?? lead.phone;
    const payload: Record<string, unknown> = {
      phone_number: phone,
      name: lead.name ?? undefined,
      tags: [eventType],
    };

    const response = await fetch(
      `https://api.callrail.com/v3/a/${accountId}/contacts.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Token token=${apiKey}`,
        },
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        { lead_id: lead.id, status: response.status, body: text },
        "[CallRail] API error"
      );
      return;
    }

    logger.info({ lead_id: lead.id, platform: "callrail" }, "[CallRail] Contact created");
  } catch (err) {
    logger.error({ err, lead_id: lead.id }, "[CallRail] Forward failed");
  }
}

// ─── ServiceTitan sub-forwarder ─────────────────────────────────────────────

async function forwardToServiceTitan(lead: Lead, _eventType: LeadEventType): Promise<void> {
  const clientId = process.env["SERVICETITAN_CLIENT_ID"];
  const clientSecret = process.env["SERVICETITAN_CLIENT_SECRET"];
  const tenantId = process.env["SERVICETITAN_TENANT_ID"];

  if (!clientId || !clientSecret || !tenantId) {
    logger.info({ lead_id: lead.id }, "[ServiceTitan] credentials not configured — skipping");
    return;
  }

  try {
    const tokenResponse = await fetch(
      "https://auth.servicetitan.io/connect/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: clientId,
          client_secret: clientSecret,
        }),
      }
    );

    if (!tokenResponse.ok) {
      const text = await tokenResponse.text();
      logger.error(
        { lead_id: lead.id, status: tokenResponse.status, body: text },
        "[ServiceTitan] Token fetch failed"
      );
      return;
    }

    const { access_token } = (await tokenResponse.json()) as { access_token: string };

    const phone = normalizePhone(lead.phone) ?? lead.phone;
    const leadPayload = {
      name: lead.name ?? "Website Lead",
      leadSource: lead.normalized_source ?? "website",
      priority: "Medium",
      status: "New",
      campaignId: null,
      contacts: phone
        ? [{ type: "Phone", value: phone }]
        : [],
      note: [lead.service, lead.message].filter(Boolean).join(" — ") || undefined,
    };

    const response = await fetch(
      `https://api.servicetitan.io/crm/v2/tenant/${tenantId}/leads`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${access_token}`,
        },
        body: JSON.stringify(leadPayload),
      }
    );

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        { lead_id: lead.id, status: response.status, body: text },
        "[ServiceTitan] API error"
      );
      return;
    }

    logger.info({ lead_id: lead.id, platform: "servicetitan" }, "[ServiceTitan] Lead created");
  } catch (err) {
    logger.error({ err, lead_id: lead.id }, "[ServiceTitan] Forward failed");
  }
}

// ─── Central fan-out ────────────────────────────────────────────────────────

/**
 * Forward a lead event to all configured external platforms simultaneously.
 * Each platform runs in isolation — a failure in one does not affect others.
 * Missing env vars cause a graceful skip with an info log (not an error).
 *
 * @param lead      — the persisted lead row from the database
 * @param eventType — the type of lead event (form_submit, phone_click, emergency_click)
 */
export async function forwardLeadEvent(
  lead: Lead,
  eventType: LeadEventType,
): Promise<void> {
  await Promise.allSettled([
    forwardToGA4(lead, eventType),
    forwardToMetaCAPI(lead, eventType),
    forwardToTikTok(lead, eventType),
    forwardToCallRail(lead, eventType),
    forwardToServiceTitan(lead, eventType),
    notifyTeam(lead, eventType),
  ]);
}
