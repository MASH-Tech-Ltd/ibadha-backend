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
  adminBroadcastNotification,
  deleteNotification,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notification.controller";
import {
  broadcastNotificationSchema,
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from "./notification.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const adminOnly = permission([ROLES.ADMIN]);

router.get("/", authGuard, userOrAdmin, validateQuery(listNotificationsQuerySchema), listNotifications);
router.get("/unread-count", authGuard, userOrAdmin, getUnreadCount);
router.patch("/read-all", authGuard, userOrAdmin, markAllNotificationsRead);
router.patch(
  "/:notificationId/read",
  authGuard,
  userOrAdmin,
  validateParams(notificationIdParamSchema),
  markNotificationRead,
);
router.delete(
  "/:notificationId",
  authGuard,
  userOrAdmin,
  validateParams(notificationIdParamSchema),
  deleteNotification,
);

router.post(
  "/admin/broadcast",
  authGuard,
  adminOnly,
  validateRequest(broadcastNotificationSchema),
  adminBroadcastNotification,
);

export const notificationRoute = router;
