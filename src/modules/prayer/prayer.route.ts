import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import { rateLimiter } from "../../middleware/rateLimiter.middleware";
import { validateQuery, validateRequest } from "../../middleware/validateRequest.middleware";
import {
  getMonthlyPrayerTimes,
  getMyPrayerTimes,
  getPrayerLogs,
  getPrayerTimes,
  updatePrayerLog,
} from "./prayer.controller";
import {
  getMonthlyPrayerQuerySchema,
  getPrayerTimesQuerySchema,
  updatePrayerLogSchema,
} from "./prayer.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const writeLimiter = rateLimiter(15, 120, "Too many prayer log updates", "prayer-write:");

// Public
router.get("/times", validateQuery(getPrayerTimesQuerySchema), getPrayerTimes);
router.get("/monthly", validateQuery(getMonthlyPrayerQuerySchema), getMonthlyPrayerTimes);

// Authenticated
router.get("/me", authGuard, userOrAdmin, getMyPrayerTimes);
router.get("/logs", authGuard, userOrAdmin, getPrayerLogs);
router.patch(
  "/logs",
  authGuard,
  userOrAdmin,
  writeLimiter,
  validateRequest(updatePrayerLogSchema),
  updatePrayerLog,
);

export const prayerRoute = router;
