import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import { rateLimiter } from "../../middleware/rateLimiter.middleware";
import { validateQuery, validateRequest } from "../../middleware/validateRequest.middleware";
import {
  getAdminAnalyticsSummary,
  getMyAnalyticsSummary,
  trackEvent,
} from "./analytics.controller";
import { adminAnalyticsQuerySchema, trackEventSchema } from "./analytics.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const adminOnly = permission([ROLES.ADMIN]);
const trackLimiter = rateLimiter(15, 300, "Too many analytics events", "analytics-evt:");

router.post(
  "/events",
  authGuard,
  userOrAdmin,
  trackLimiter,
  validateRequest(trackEventSchema),
  trackEvent,
);
router.get("/me", authGuard, userOrAdmin, getMyAnalyticsSummary);
router.get(
  "/admin/summary",
  authGuard,
  adminOnly,
  validateQuery(adminAnalyticsQuerySchema),
  getAdminAnalyticsSummary,
);

export const analyticsRoute = router;
