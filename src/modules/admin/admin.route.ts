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
  getAdminOverview,
  getAdminUserDetails,
  listAdminCommunityPosts,
  listAdminUsers,
  listCommunityReports,
  listVoiceRoomReports,
  resolveCommunityReport,
  resolveVoiceRoomReport,
  updateUserStatus,
} from "./admin.controller";
import {
  listAdminUsersQuerySchema,
  listReportsQuerySchema,
  reportIdParamSchema,
  resolveReportSchema,
  updateUserStatusSchema,
  userIdParamSchema,
} from "./admin.validation";

const router = Router();
const adminOnly = permission([ROLES.ADMIN]);

router.use(authGuard, adminOnly);

router.get("/overview", getAdminOverview);
router.get("/users", validateQuery(listAdminUsersQuerySchema), listAdminUsers);
router.get(
  "/users/:userId/details",
  validateParams(userIdParamSchema),
  getAdminUserDetails,
);
router.patch(
  "/users/:userId/status",
  validateParams(userIdParamSchema),
  validateRequest(updateUserStatusSchema),
  updateUserStatus,
);

router.get("/community/posts", validateQuery(listReportsQuerySchema), listAdminCommunityPosts);
router.get("/reports/community", validateQuery(listReportsQuerySchema), listCommunityReports);
router.patch(
  "/reports/community/:reportId",
  validateParams(reportIdParamSchema),
  validateRequest(resolveReportSchema),
  resolveCommunityReport,
);

router.get("/reports/voice-rooms", validateQuery(listReportsQuerySchema), listVoiceRoomReports);
router.patch(
  "/reports/voice-rooms/:reportId",
  validateParams(reportIdParamSchema),
  validateRequest(resolveReportSchema),
  resolveVoiceRoomReport,
);

export const adminRoute = router;
