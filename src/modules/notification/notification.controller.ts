import { Request, Response } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  adminBroadcastNotificationService,
  deleteNotificationService,
  getUnreadCountService,
  listNotificationsService,
  markAllNotificationsReadService,
  markNotificationReadService,
} from "./notification.service";

const uid = (req: Request) => new Types.ObjectId(String(req.user!._id));

export const listNotifications = asyncHandler(async (req: Request, res: Response) => {
  const result = await listNotificationsService(uid(req), req.query as never);
  ApiResponse.sendSuccess(
    res,
    200,
    "Notifications fetched",
    { notifications: result.items, unreadCount: result.unreadCount },
    result.meta,
  );
});

export const getUnreadCount = asyncHandler(async (req: Request, res: Response) => {
  const data = await getUnreadCountService(uid(req));
  ApiResponse.sendSuccess(res, 200, "Unread count fetched", data);
});

export const markNotificationRead = asyncHandler(async (req: Request, res: Response) => {
  const updated = await markNotificationReadService(
    uid(req),
    String(req.params.notificationId),
  );
  ApiResponse.sendSuccess(res, 200, "Notification marked as read", updated);
});

export const markAllNotificationsRead = asyncHandler(async (req: Request, res: Response) => {
  const result = await markAllNotificationsReadService(uid(req));
  ApiResponse.sendSuccess(res, 200, "All notifications marked as read", result);
});

export const deleteNotification = asyncHandler(async (req: Request, res: Response) => {
  await deleteNotificationService(uid(req), String(req.params.notificationId));
  ApiResponse.sendSuccess(res, 200, "Notification deleted", null);
});

export const adminBroadcastNotification = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await adminBroadcastNotificationService(req.body);
    ApiResponse.sendSuccess(res, 201, "Notification(s) sent", result);
  },
);
