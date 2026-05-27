import { Router, type IRouter } from "express";
import healthRouter from "./health";
import trackingRouter from "./tracking";
import leadsRouter from "./leads";
import adminRouter from "./admin";
import authRouter from "./auth";
import auditRouter from "./audit";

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
 * Audit & lead incubation routes (admin-only).
 * POST/GET /api/audit/*
 */
router.use(auditRouter);

export default router;
