import CustomError from "../../helpers/CustomError";
import { ERROR_CODES } from "../../config/constants";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import {
  CommunityPostModel,
  CommunityReportModel,
} from "../community/community.models";
import { userModel } from "../user/user.models";
import {
  VoiceRoomModel,
  VoiceRoomParticipantModel,
  VoiceRoomReportModel,
} from "../voice-room/voiceRoom.models";

export const getAdminOverviewService = async () => {
  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    liveVoiceRooms,
    totalCommunityPosts,
    pendingCommunityReports,
    pendingVoiceReports,
  ] = await Promise.all([
    userModel.countDocuments({ isDeleted: false }),
    userModel.countDocuments({ isDeleted: false, status: "active" }),
    userModel.countDocuments({ isDeleted: false, status: { $in: ["suspended", "banned"] } }),
    VoiceRoomModel.countDocuments({ status: "live" }),
    CommunityPostModel.countDocuments({ isDeleted: false }),
    CommunityReportModel.countDocuments({ status: "pending" }),
    VoiceRoomReportModel.countDocuments({ status: "pending" }),
  ]);

  return {
    users: { total: totalUsers, active: activeUsers, restricted: suspendedUsers },
    voiceRooms: { live: liveVoiceRooms },
    community: { totalPosts: totalCommunityPosts },
    moderation: {
      pendingCommunityReports,
      pendingVoiceReports,
      totalPending: pendingCommunityReports + pendingVoiceReports,
    },
  };
};

export const listAdminUsersService = async (query: {
  status?: string;
  role?: string;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 100);
  const filter: Record<string, unknown> = { isDeleted: false };
  if (query.status) filter.status = query.status;
  if (query.role) filter.role = query.role;
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
  }

  const [items, total] = await Promise.all([
    userModel
      .find(filter)
      .select("fullName email phone role status country createdAt lastLoginAt avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    userModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

export const updateUserStatusService = async (
  userId: string,
  status: "active" | "suspended" | "banned",
) => {
  const update: Record<string, unknown> = { status };
  if (status !== "active") {
    update.refreshToken = []; // Revoke active sessions immediately
  }
  const updated = await userModel
    .findOneAndUpdate({ _id: userId, isDeleted: false }, { $set: update }, { new: true })
    .select("fullName email role status")
    .lean();

  if (!updated) {
    throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
  }
  return updated;
};

export const updateUserRoleService = async (
  userId: string,
  role: "user" | "admin",
) => {
  const updated = await userModel
    .findOneAndUpdate({ _id: userId, isDeleted: false }, { $set: { role } }, { new: true })
    .select("fullName email role status")
    .lean();

  if (!updated) {
    throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
  }
  return updated;
};

export const listCommunityReportsService = async (query: {
  status?: string;
  page?: number;
  limit?: number;
}) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 100);
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    CommunityReportModel.find(filter)
      .populate("reporter", "fullName email")
      .populate("post", "content author isDeleted")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CommunityReportModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

export const resolveCommunityReportService = async (
  reportId: string,
  payload: { status: "reviewed" | "resolved"; removeTarget: boolean },
) => {
  const report = await CommunityReportModel.findByIdAndUpdate(
    reportId,
    { $set: { status: payload.status } },
    { new: true },
  );
  if (!report) {
    throw new CustomError(404, "Report not found", ERROR_CODES.NOT_FOUND);
  }

  if (payload.removeTarget) {
    await CommunityPostModel.updateOne({ _id: report.post }, { $set: { isDeleted: true } });
  }
  return report;
};

export const listVoiceRoomReportsService = async (query: {
  status?: string;
  page?: number;
  limit?: number;
}) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 100);
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    VoiceRoomReportModel.find(filter)
      .populate("reporter", "fullName email")
      .populate("reportedUser", "fullName email")
      .populate("room", "title status host")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    VoiceRoomReportModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

export const resolveVoiceRoomReportService = async (
  reportId: string,
  payload: { status: "reviewed" | "resolved"; removeTarget: boolean },
) => {
  const report = await VoiceRoomReportModel.findByIdAndUpdate(
    reportId,
    { $set: { status: payload.status } },
    { new: true },
  );
  if (!report) {
    throw new CustomError(404, "Report not found", ERROR_CODES.NOT_FOUND);
  }

  if (payload.removeTarget) {
    await VoiceRoomModel.updateOne(
      { _id: report.room },
      { $set: { status: "ended", endedAt: new Date(), participantCount: 0, speakerCount: 0 } },
    );
    await VoiceRoomParticipantModel.updateMany(
      { room: report.room, isActive: true },
      { $set: { isActive: false, leftAt: new Date() } },
    );
  }
  return report;
};
