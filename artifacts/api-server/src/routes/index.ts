import { Router, type IRouter } from "express";
import healthRouter from "./health";
import trackingRouter from "./tracking";
import leadsRouter from "./leads";
import adminRouter from "./admin";
import adminSeedRouter from "./admin-seed";
import demoRouter from "./demo";
import authRouter from "./auth";
import auditRouter from "./audit";
import auditWebhooksRouter from "./audit-webhooks";
import twilioRouter from "./twilio";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);

/**
 * Tracking routes — server-side analytics and attribution storage.
 * POST /api/track-lead, /api/track-phone, /api/track-event
 * GET  /api/attribution-data (debug)
 */
router.use(trackingRouter);

/**
 * Admin lead-management routes (read-only).
 * GET /api/admin/leads
 */
router.use(leadsRouter);

/**
 * Dashboard endpoints powering the /admin lead-intelligence page.
 * GET /api/admin/{overview,feed,campaigns,landing-pages,sessions,sources}
 */
router.use(adminRouter);

/**
 * Admin seed action — POST /api/admin/seed-test-leads
 * Inserts 10 test leads (5 form + 5 phone) tagged is_test=true.
 */
router.use(adminSeedRouter);

/**
 * Public demo admin routes — auth-less, hard-filtered to is_test=true.
 * GET /api/demo/admin/*
 */
router.use(demoRouter);

/**
 * Twilio call tracking webhooks — public (Twilio servers, not browsers).
 * POST /api/twilio/voice   — TwiML to forward inbound call
 * POST /api/twilio/status  — Status callback; records completed calls as leads
 * Requests are signature-verified using TWILIO_AUTH_TOKEN.
 */
router.use(twilioRouter);

/**
 * Audit webhook + tracking endpoints (public, must be registered BEFORE
 * the admin-gated auditRouter so the requireAdmin middleware doesn't catch
 * the SendGrid POST or the tracking-pixel GET).
 * POST /api/audit/webhooks/sendgrid/:secret
 * GET  /api/audit/track/open/:outreachId.gif
 * GET  /api/audit/email-config
 */
router.use(auditWebhooksRouter);

/**
 * Audit & lead incubation routes (admin-only).
 * POST/GET /api/audit/*
 */
router.use(auditRouter);

export default router;
