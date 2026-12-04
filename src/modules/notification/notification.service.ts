import { Types } from "mongoose";
import CustomError from "../../helpers/CustomError";
import { ERROR_CODES } from "../../config/constants";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import { userModel } from "../user/user.models";
import { NotificationType } from "./notification.interface";
import { NotificationModel } from "./notification.models";

export const createNotificationService = async (payload: {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}) => {
  return NotificationModel.create({
    user: payload.userId,
    type: payload.type,
    title: payload.title,
    body: payload.body,
    data: payload.data,
  });
};

export const listNotificationsService = async (
  userId: Types.ObjectId,
  query: {
    type?: NotificationType;
    unreadOnly?: boolean;
    page?: number;
    limit?: number;
  },
) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 50);
  const filter: Record<string, unknown> = { user: userId };
  if (query.type) filter.type = query.type;
  if (query.unreadOnly) filter.isRead = false;

  const [items, total, unreadCount] = await Promise.all([
    NotificationModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments({ user: userId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    meta: buildPaginationMeta(page, limit, total),
  };
};

export const getUnreadCountService = async (userId: Types.ObjectId) => {
  const unreadCount = await NotificationModel.countDocuments({
    user: userId,
    isRead: false,
  });
  return { unreadCount };
};

export const markNotificationReadService = async (
  userId: Types.ObjectId,
  notificationId: string,
) => {
  const updated = await NotificationModel.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true },
  ).lean();

  if (!updated) {
    throw new CustomError(404, "Notification not found", ERROR_CODES.NOT_FOUND);
  }
  return updated;
};

export const markAllNotificationsReadService = async (userId: Types.ObjectId) => {
  const result = await NotificationModel.updateMany(
    { user: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );
  return { modifiedCount: result.modifiedCount };
};

export const deleteNotificationService = async (
  userId: Types.ObjectId,
  notificationId: string,
) => {
  const deleted = await NotificationModel.findOneAndDelete({
    _id: notificationId,
    user: userId,
  }).lean();
  if (!deleted) {
    throw new CustomError(404, "Notification not found", ERROR_CODES.NOT_FOUND);
  }
  return deleted;
};

export const adminBroadcastNotificationService = async (payload: {
  userId?: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}) => {
  if (payload.userId) {
    const doc = await NotificationModel.create({
      user: payload.userId,
      type: payload.type,
      title: payload.title,
      body: payload.body,
      data: payload.data,
    });
    return { sentCount: 1, notification: doc };
  }

  const users = await userModel
    .find({ status: "active", isDeleted: false })
    .select("_id")
    .lean();

  if (users.length === 0) return { sentCount: 0 };

  const docs = users.map((u) => ({
    user: u._id,
    type: payload.type,
    title: payload.title,
    body: payload.body,
    data: payload.data,
  }));

  await NotificationModel.insertMany(docs, { ordered: false });
  return { sentCount: docs.length };
};
