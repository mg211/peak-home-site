/**
 * Twilio Call Tracking Routes
 * ============================
 *
 * Two endpoints handle the full call lifecycle:
 *
 *   POST /api/twilio/voice  — Returns TwiML instructing Twilio to forward
 *                             the inbound call to the real business number.
 *                             Called by Twilio when a call arrives.
 *
 *   POST /api/twilio/status — Status callback fired by Twilio when the call
 *                             ends. Records a `phone_call` lead row with the
 *                             caller's number, duration, and any UTM params
 *                             embedded in the webhook URL.
 *
 * SECURITY:
 * Every inbound request is verified with Twilio's HMAC-SHA1 signature
 * using TWILIO_AUTH_TOKEN. Requests that fail validation receive 403.
 * If TWILIO_AUTH_TOKEN is not configured, validation is skipped with a
 * warning — useful during local development only.
 *
 * ATTRIBUTION VIA URL QUERY PARAMS:
 * Twilio forwards any query parameters you append to the webhook URL to
 * each request it makes. To attribute calls to a campaign, configure the
 * webhook URL in the Twilio console with UTM params:
 *
 *   https://your-domain.com/api/twilio/status?utm_source=google&utm_campaign=ac-repair
 *
 * These params will be present on every status callback for that number.
 *
 * REQUIRED ENV VARS:
 *   TWILIO_AUTH_TOKEN       — From your Twilio console (used for sig validation)
 *   TWILIO_FORWARD_TO       — The real business number to forward calls to
 *                             (defaults to +14045803535)
 *
 * OPTIONAL ENV VARS:
 *   TWILIO_WEBHOOK_BASE_URL — Override the base URL for signature validation,
 *                             e.g. "https://your-domain.replit.app". Required
 *                             when running behind a reverse proxy (Replit, etc.)
 *                             that changes the Host header.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import twilio from "twilio";
import { logger } from "../lib/logger";
import { insertLead } from "../database/leads-repo";
import { forwardLeadEvent } from "../services/event-forwarder";
import { normalizeSource } from "../lib/normalize-source";
import { normalizePhone } from "../lib/normalize-phone";
import { insertLeadSchema } from "@workspace/db";

const router: IRouter = Router();

const FORWARD_TO = process.env["TWILIO_FORWARD_TO"] ?? "+14045803535";
const AUTH_TOKEN = process.env["TWILIO_AUTH_TOKEN"];

/**
 * Validate a Twilio webhook request using HMAC-SHA1 signature verification.
 *
 * Returns true if the request is valid.
 *
 * When TWILIO_AUTH_TOKEN is not configured:
 *   - In development (NODE_ENV=development): logs a warning and allows the
 *     request through so the endpoints can be tested locally without a token.
 *   - In all other environments: rejects the request with a logged error.
 *     This prevents forged webhook submissions (lead injection) in production.
 */
function validateTwilioSignature(req: Request): boolean {
  if (!AUTH_TOKEN) {
    if (process.env["NODE_ENV"] === "development") {
      logger.warn(
        "[Twilio] TWILIO_AUTH_TOKEN not configured — bypassing signature check (development only)"
      );
      return true;
    }
    logger.error(
      "[Twilio] TWILIO_AUTH_TOKEN not configured — rejecting request (set the secret to enable webhooks)"
    );
    return false;
  }

  // Build the full canonical URL that Twilio signed.
  // Behind a reverse proxy the Host header may be the proxy's host, so we
  // allow an explicit override via TWILIO_WEBHOOK_BASE_URL.
  const baseUrl =
    process.env["TWILIO_WEBHOOK_BASE_URL"] ??
    `${req.protocol}://${req.get("host")}`;
  const url = `${baseUrl}${req.originalUrl}`;

  const signature = (req.get("X-Twilio-Signature") as string) ?? "";
  const params = req.body as Record<string, string>;

  const isValid = twilio.validateRequest(AUTH_TOKEN, signature, url, params);

  if (!isValid) {
    logger.warn({ url, sig: signature.slice(0, 8) + "…" }, "[Twilio] Invalid signature — rejecting");
  }

  return isValid;
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/twilio/voice
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns TwiML that dials the real business number.
 * Twilio calls this endpoint when an inbound call arrives on your number.
 *
 * TwiML produced:
 *   <Response>
 *     <Dial><Number>+14045803535</Number></Dial>
 *   </Response>
 *
 * Configure this URL as the "A Call Comes In" webhook on your Twilio number.
 */
router.post("/twilio/voice", (req: Request, res: Response) => {
  if (!validateTwilioSignature(req)) {
    res.status(403).send("Forbidden");
    return;
  }

  const twiml = new twilio.twiml.VoiceResponse();
  const dial = twiml.dial();
  dial.number(FORWARD_TO);

  logger.info(
    { from: req.body.From, to: req.body.To, forwarding_to: FORWARD_TO },
    "[Twilio] Inbound call — forwarding"
  );

  res.type("text/xml");
  res.send(twiml.toString());
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/twilio/status
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Status callback — Twilio calls this when the call ends.
 *
 * Records a `phone_call` lead row for any completed inbound call:
 *   - phone       → caller's From number (normalized to E.164)
 *   - lead_type   → "phone_call" (distinct from "phone_click")
 *   - message     → call duration in seconds
 *   - utm_*       → extracted from query params on this webhook URL
 *
 * Configure this URL as the "Call Status Changes" callback on your Twilio
 * number, appending any campaign UTM params you want to attribute:
 *   https://your-domain.com/api/twilio/status?utm_source=google&utm_campaign=ac-repair
 */
router.post("/twilio/status", async (req: Request, res: Response) => {
  if (!validateTwilioSignature(req)) {
    res.status(403).send("Forbidden");
    return;
  }

  const {
    CallStatus,
    CallSid,
    From,
    To,
    CallDuration,
    Direction,
  } = req.body as Record<string, string>;

  logger.info(
    { CallSid, CallStatus, From, Duration: CallDuration, Direction },
    "[Twilio] Status callback received"
  );

  // Only record fully completed calls to avoid duplicate rows for
  // in-progress / ringing / no-answer states.
  if (CallStatus !== "completed") {
    res.sendStatus(204);
    return;
  }

  // Only record inbound calls (Direction = "inbound")
  // Outbound test calls from the Twilio console have Direction = "outbound-api"
  if (Direction && !Direction.startsWith("inbound")) {
    logger.info({ Direction }, "[Twilio] Skipping non-inbound call");
    res.sendStatus(204);
    return;
  }

  // UTM params embedded in the webhook URL query string
  const utmSource = (req.query["utm_source"] as string) || null;
  const utmMedium = (req.query["utm_medium"] as string) || "phone";
  const utmCampaign = (req.query["utm_campaign"] as string) || null;
  const utmContent = (req.query["utm_content"] as string) || null;

  const normalizedSrc = normalizeSource(utmSource, utmMedium, null, null);
  const durationSecs = CallDuration ? parseInt(CallDuration, 10) : null;

  const candidate = {
    name: null,
    phone: normalizePhone(From) ?? From ?? null,
    email: null,
    service: null,
    message: durationSecs !== null
      ? `Inbound call — ${durationSecs}s duration`
      : "Inbound call",
    page_url: To ?? null,
    utm_source: utmSource,
    utm_medium: utmMedium,
    utm_campaign: utmCampaign,
    gclid: null,
    fbclid: null,
    lead_type: "phone_call",
    landing_page: null,
    device_type: "mobile",
    normalized_source: normalizedSrc,
    raw_payload: { ...req.body, ...req.query } as Record<string, unknown>,
    visitor_id: null,
    session_id: null,
    is_test: false,
  };

  const parsed = insertLeadSchema.safeParse(candidate);
  if (!parsed.success) {
    logger.warn(
      { issues: parsed.error.issues, candidate },
      "[Twilio] Lead validation failed — not recording"
    );
    res.sendStatus(204);
    return;
  }

  try {
    const lead = await insertLead(parsed.data);
    logger.info(
      { lead_id: lead.id, from: From, duration: CallDuration, utm: utmSource },
      "[Twilio] Call lead recorded"
    );
    void forwardLeadEvent(lead, "phone_call");
  } catch (err) {
    logger.error({ err, From, CallSid }, "[Twilio] Failed to record call lead");
  }

  // Always 204 — Twilio does not need a response body for status callbacks
  res.sendStatus(204);
});

export default router;
