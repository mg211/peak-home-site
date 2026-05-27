/**
 * Outreach Email Sender
 * =====================
 *
 * Thin wrapper around the SendGrid v3 Mail Send API. Uses raw fetch to match
 * the existing notifications.ts pattern (no SDK dependency).
 *
 * Required env vars (gracefully no-ops if missing):
 *   SENDGRID_API_KEY        — SendGrid API key with Mail Send scope
 *   OUTREACH_FROM_EMAIL     — verified sender (e.g. matt@rapidresponseatl.com)
 *   OUTREACH_FROM_NAME      — display name (defaults to "Rapid Response")
 *
 * Open + bounce tracking comes via SendGrid's Event Webhook (see
 * routes/audit-webhooks.ts). We pass our outreach_attempts.id through
 * custom_args so the webhook can find the row.
 */

import { logger } from "../lib/logger";

export type SendResult =
  | { ok: true; messageId: string; provider: "sendgrid" }
  | { ok: false; skipped: true; reason: string }
  | { ok: false; skipped: false; error: string };

export function isEmailConfigured(): boolean {
  return Boolean(
    process.env["SENDGRID_API_KEY"] && process.env["OUTREACH_FROM_EMAIL"],
  );
}

export function getFromAddress(): { email: string; name: string } | null {
  const email = process.env["OUTREACH_FROM_EMAIL"];
  if (!email) return null;
  return {
    email,
    name: process.env["OUTREACH_FROM_NAME"] ?? "Rapid Response",
  };
}

/**
 * Convert a plain-text outreach body to a minimal HTML version so SendGrid's
 * open-tracking pixel has a place to live. Preserves paragraph breaks.
 */
function plainToHtml(body: string): string {
  const escaped = body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const paragraphs = escaped
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px 0;">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:14px;line-height:1.5;color:#111;">${paragraphs}</div>`;
}

export async function sendOutreachEmail(input: {
  to: string;
  subject: string;
  body: string;
  outreachId: string;
  businessId: string;
}): Promise<SendResult> {
  const apiKey = process.env["SENDGRID_API_KEY"];
  const from = getFromAddress();

  if (!apiKey || !from) {
    return {
      ok: false,
      skipped: true,
      reason:
        "Email sending not configured (SENDGRID_API_KEY + OUTREACH_FROM_EMAIL required)",
    };
  }

  const payload = {
    personalizations: [
      {
        to: [{ email: input.to }],
        subject: input.subject,
        custom_args: {
          outreach_id: input.outreachId,
          business_id: input.businessId,
        },
      },
    ],
    from: { email: from.email, name: from.name },
    reply_to: { email: from.email, name: from.name },
    content: [
      { type: "text/plain", value: input.body },
      { type: "text/html", value: plainToHtml(input.body) },
    ],
    tracking_settings: {
      open_tracking: { enable: true },
      click_tracking: { enable: false },
      subscription_tracking: { enable: false },
    },
    mail_settings: {
      sandbox_mode: { enable: false },
    },
  };

  try {
    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      logger.error(
        { status: res.status, body: text.slice(0, 500) },
        "[outreach] SendGrid send failed",
      );
      return {
        ok: false,
        skipped: false,
        error: `SendGrid ${res.status}: ${text.slice(0, 200)}`,
      };
    }

    // SendGrid returns 202 with X-Message-Id header on success
    const messageId =
      res.headers.get("x-message-id") ?? `sg-${Date.now()}-${input.outreachId}`;
    logger.info(
      { outreach_id: input.outreachId, message_id: messageId },
      "[outreach] email sent via SendGrid",
    );
    return { ok: true, messageId, provider: "sendgrid" };
  } catch (err) {
    logger.error({ err }, "[outreach] SendGrid send threw");
    return {
      ok: false,
      skipped: false,
      error: err instanceof Error ? err.message : "unknown error",
    };
  }
}
