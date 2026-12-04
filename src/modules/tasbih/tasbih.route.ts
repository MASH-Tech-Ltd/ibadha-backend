import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import { rateLimiter } from "../../middleware/rateLimiter.middleware";
import {
  validateParams,
  validateQuery,
  validateRequest,
} from "../../middleware/validateRequest.middleware";
import {
  createTasbihPreset,
  deleteTasbihPreset,
  getTasbihOverview,
  listTasbihHistory,
  recordTasbihCount,
  updateDailyGoal,
} from "./tasbih.controller";
import {
  createPresetSchema,
  listHistoryQuerySchema,
  presetIdParamSchema,
  tasbihCountSchema,
  updateDailyGoalSchema,
} from "./tasbih.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const countLimiter = rateLimiter(1, 180, "Too many tasbih count updates", "tasbih-count:");

router.get("/overview", authGuard, userOrAdmin, getTasbihOverview);
router.post(
  "/presets",
  authGuard,
  userOrAdmin,
  validateRequest(createPresetSchema),
  createTasbihPreset,
);
router.delete(
  "/presets/:presetId",
  authGuard,
  userOrAdmin,
  validateParams(presetIdParamSchema),
  deleteTasbihPreset,
);
router.post(
  "/count",
  authGuard,
  userOrAdmin,
  countLimiter,
  validateRequest(tasbihCountSchema),
  recordTasbihCount,
);
router.patch(
  "/goal",
  authGuard,
  userOrAdmin,
  validateRequest(updateDailyGoalSchema),
  updateDailyGoal,
);
router.get(
  "/history",
  authGuard,
  userOrAdmin,
  validateQuery(listHistoryQuerySchema),
  listTasbihHistory,
);

export const tasbihRoute = router;
