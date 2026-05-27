import { Router, type IRouter } from "express";
import healthRouter from "./health";
import trackingRouter from "./tracking";
import leadsRouter from "./leads";
import authRouter from "./auth";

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

export default router;
