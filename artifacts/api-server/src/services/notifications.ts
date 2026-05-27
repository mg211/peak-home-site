/**
 * Lead Notification Service
 * =========================
 *
 * Sends real-time alerts to the team the moment a new lead is captured.
 * Fire-and-forget — failures are logged but never block the API response
 * or affect Notion sync / platform forwarding.
 *
 * TWO CHANNELS (each activates independently via env vars):
 *
 *   Email via SendGrid
 *   ──────────────────
 *   SENDGRID_API_KEY      — your SendGrid API key
 *   NOTIFICATION_EMAIL    — recipient address (e.g. dispatcher@company.com)
 *   NOTIFICATION_FROM_EMAIL — verified sender address (defaults to no-reply@rapidresponseatl.com)
 *
 *   SMS via Twilio
 *   ──────────────
 *   TWILIO_ACCOUNT_SID    — Twilio account SID (starts with AC...)
 *   TWILIO_AUTH_TOKEN     — Twilio auth token
 *   TWILIO_FROM           — your Twilio phone number in E.164 (+14045550000)
 *   NOTIFICATION_PHONE    — recipient phone number in E.164 (+14045551234)
 *
 * If none of the env vars are set, this module is a no-op (logs one info line
 * per lead and returns). Partial config (e.g. only SendGrid keys set) enables
 * only the configured channel.
 *
 * EMERGENCY leads get an "🚨 URGENT" prefix so they surface immediately in
 * notification threads.
 */

import { logger } from "../lib/logger";
import type { Lead } from "@workspace/db";
import type { LeadEventType } from "./event-forwarder";

// ─── Message builders ────────────────────────────────────────────────────────

function buildSubject(lead: Lead, eventType: LeadEventType): string {
  const prefix = eventType === "emergency_click" ? "🚨 URGENT — " : "";
  const typeLabel =
    eventType === "emergency_click"
      ? "Emergency Call"
      : eventType === "phone_click"
        ? "Phone Click"
        : "Form Lead";
  const name = lead.name ?? "Unknown";
  return `${prefix}New ${typeLabel}: ${name}`;
}

function buildBody(lead: Lead, eventType: LeadEventType): string {
  const lines: string[] = [];

  if (eventType === "emergency_click") {
    lines.push("⚠️  EMERGENCY LEAD — respond immediately\n");
  }

  lines.push(`Type:      ${eventType.replace(/_/g, " ")}`);
  lines.push(`Name:      ${lead.name ?? "—"}`);
  lines.push(`Phone:     ${lead.phone ?? "—"}`);
  lines.push(`Email:     ${lead.email ?? "—"}`);
  lines.push(`Service:   ${lead.service ?? "—"}`);
  if (lead.message) lines.push(`Message:   ${lead.message}`);
  lines.push("");
  lines.push(`Source:    ${lead.normalized_source ?? lead.utm_source ?? "direct"}`);
  if (lead.utm_campaign) lines.push(`Campaign:  ${lead.utm_campaign}`);
  lines.push(`Landing:   ${lead.landing_page ?? lead.page_url ?? "—"}`);
  lines.push(`Device:    ${lead.device_type ?? "—"}`);
  lines.push(`Lead #:    ${lead.id}`);
  lines.push(`Time:      ${new Date(lead.created_at).toLocaleString("en-US", { timeZone: "America/New_York" })} ET`);
  lines.push("");
  lines.push("View in dashboard: https://rapidresponseatl.com/admin/leads");

  return lines.join("\n");
}

/** Compact single-line SMS body (≤160 chars ideally). */
function buildSMSBody(lead: Lead, eventType: LeadEventType): string {
  const urgent = eventType === "emergency_click" ? "URGENT " : "";
  const type =
    eventType === "emergency_click"
      ? "Emergency"
      : eventType === "phone_click"
        ? "Phone click"
        : "Form lead";
  const name = lead.name ?? "Unknown";
  const phone = lead.phone ?? "no phone";
  const service = lead.service ? ` (${lead.service})` : "";
  const page = lead.landing_page ?? lead.page_url;
  const pageStr = page ? ` Page: ${page}.` : "";
  return `${urgent}${type}: ${name}, ${phone}${service}.${pageStr} Lead #${lead.id} rapidresponseatl.com/admin/leads`;
}

// ─── SendGrid sub-sender ─────────────────────────────────────────────────────

async function sendEmail(lead: Lead, eventType: LeadEventType): Promise<void> {
  const apiKey = process.env["SENDGRID_API_KEY"];
  const toEmail = process.env["NOTIFICATION_EMAIL"];

  if (!apiKey || !toEmail) {
    logger.info({ lead_id: lead.id }, "[Notify/Email] Not configured — skipping");
    return;
  }

  const fromEmail =
    process.env["NOTIFICATION_FROM_EMAIL"] ?? "no-reply@rapidresponseatl.com";

  const subject = buildSubject(lead, eventType);
  const text = buildBody(lead, eventType);

  try {
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: toEmail }] }],
        from: { email: fromEmail, name: "Rapid Response Leads" },
        subject,
        content: [{ type: "text/plain", value: text }],
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error(
        { lead_id: lead.id, status: response.status, body },
        "[Notify/Email] SendGrid error"
      );
      return;
    }

    logger.info({ lead_id: lead.id, to: toEmail }, "[Notify/Email] Email sent");
  } catch (err) {
    logger.error({ err, lead_id: lead.id }, "[Notify/Email] Email send failed");
  }
}

// ─── Twilio sub-sender ───────────────────────────────────────────────────────

async function sendSMS(lead: Lead, eventType: LeadEventType): Promise<void> {
  const accountSid = process.env["TWILIO_ACCOUNT_SID"];
  const authToken = process.env["TWILIO_AUTH_TOKEN"];
  const fromPhone = process.env["TWILIO_FROM"];
  const toPhone = process.env["NOTIFICATION_PHONE"];

  if (!accountSid || !authToken || !fromPhone || !toPhone) {
    logger.info({ lead_id: lead.id }, "[Notify/SMS] Not configured — skipping");
    return;
  }

  const body = buildSMSBody(lead, eventType).slice(0, 1600); // Twilio max
  const credentials = Buffer.from(`${accountSid}:${authToken}`).toString("base64");

  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${credentials}`,
        },
        body: new URLSearchParams({ To: toPhone, From: fromPhone, Body: body }),
      }
    );

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        { lead_id: lead.id, status: response.status, body: text },
        "[Notify/SMS] Twilio error"
      );
      return;
    }

    logger.info({ lead_id: lead.id, to: toPhone }, "[Notify/SMS] SMS sent");
  } catch (err) {
    logger.error({ err, lead_id: lead.id }, "[Notify/SMS] SMS send failed");
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Fire email and/or SMS notifications for a new lead.
 * Both channels run in parallel; neither failure affects the other.
 * Called from event-forwarder.ts as part of the platform fan-out.
 */
export async function notifyTeam(
  lead: Lead,
  eventType: LeadEventType,
): Promise<void> {
  await Promise.allSettled([
    sendEmail(lead, eventType),
    sendSMS(lead, eventType),
  ]);
}
