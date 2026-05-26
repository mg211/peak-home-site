import { Router, type IRouter } from "express";
import healthRouter from "./health";
import trackingRouter from "./tracking";

const router: IRouter = Router();

router.use(healthRouter);

/**
 * Tracking routes — server-side analytics and attribution storage.
 * POST /api/track-lead, /api/track-phone, /api/track-event
 * GET  /api/attribution-data (debug)
 */
router.use(trackingRouter);

export default router;
