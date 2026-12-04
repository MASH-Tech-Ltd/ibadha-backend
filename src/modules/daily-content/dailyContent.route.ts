import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import {
  validateParams,
  validateQuery,
  validateRequest,
} from "../../middleware/validateRequest.middleware";
import {
  adminCreateDailyContent,
  adminDeleteDailyContent,
  adminUpdateDailyContent,
  getTodayDailyContent,
  listDailyContent,
} from "./dailyContent.controller";
import {
  contentIdParamSchema,
  createDailyContentSchema,
  listDailyContentQuerySchema,
  updateDailyContentSchema,
} from "./dailyContent.validation";

const router = Router();
const adminOnly = permission([ROLES.ADMIN]);

// Public
router.get("/today", getTodayDailyContent);
router.get("/", validateQuery(listDailyContentQuerySchema), listDailyContent);

// Admin
router.post(
  "/admin",
  authGuard,
  adminOnly,
  validateRequest(createDailyContentSchema),
  adminCreateDailyContent,
);
router.patch(
  "/admin/:contentId",
  authGuard,
  adminOnly,
  validateParams(contentIdParamSchema),
  validateRequest(updateDailyContentSchema),
  adminUpdateDailyContent,
);
router.delete(
  "/admin/:contentId",
  authGuard,
  adminOnly,
  validateParams(contentIdParamSchema),
  adminDeleteDailyContent,
);

export const dailyContentRoute = router;
