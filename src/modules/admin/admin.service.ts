import { Types } from "mongoose";
import CustomError from "../../helpers/CustomError";
import { ERROR_CODES } from "../../config/constants";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import {
  CommunityPostModel,
  CommunityReportModel,
} from "../community/community.models";
import { PrayerLogModel } from "../prayer/prayer.models";
import {
  khatamPlanModel,
  quranBookmarkModel,
  quranNoteModel,
  readingProgressModel,
} from "../quran/quran.models";
import { UserScoreModel } from "../ranking/ranking.models";
import { TasbihStatsModel } from "../tasbih/tasbih.models";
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
      .select(
        "fullName username email phone role status provider country language gender bio location followersCount followingCount settings.madhab settings.calculationMethod isEmailVerified isPhoneVerified createdAt lastLoginAt avatar",
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    userModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

export const getAdminUserDetailsService = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const user = await userModel
    .findOne({ _id: userObjectId, isDeleted: false })
    .select(
      "fullName username email phone role status provider country language gender bio location followersCount followingCount settings.madhab settings.calculationMethod isEmailVerified isPhoneVerified createdAt lastLoginAt avatar",
    )
    .lean();

  if (!user) {
    throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
  }

  const [
    score,
    prayerDaysLogged,
    prayerAgg,
    recentPrayers,
    tasbihStats,
    readingProgress,
    khatamPlans,
    bookmarksCount,
    notesCount,
    communityPostsCount,
    voiceRoomsJoinedCount,
  ] = await Promise.all([
    UserScoreModel.findOne({ user: userObjectId }).lean(),
    PrayerLogModel.countDocuments({ user: userObjectId }),
    PrayerLogModel.aggregate<{ totalCompleted: number }>([
      { $match: { user: userObjectId } },
      { $group: { _id: null, totalCompleted: { $sum: "$completedCount" } } },
    ]),
    PrayerLogModel.find({ user: userObjectId })
      .sort({ date: -1 })
      .limit(7)
      .select("date completedCount fajr dhuhr asr maghrib isha")
      .lean(),
    TasbihStatsModel.findOne({ user: userObjectId }).lean(),
    readingProgressModel.findOne({ userId: userObjectId }).lean(),
    khatamPlanModel
      .find({ userId: userObjectId })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("title dailyTargetAyahs completedAyahs totalAyahs isActive startDate targetEndDate")
      .lean(),
    quranBookmarkModel.countDocuments({ userId: userObjectId }),
    quranNoteModel.countDocuments({ userId: userObjectId }),
    CommunityPostModel.countDocuments({ author: userObjectId, isDeleted: false }),
    VoiceRoomParticipantModel.countDocuments({ user: userObjectId }),
  ]);

  let currentRank: number | null = null;
  if (score) {
    const aheadCount = await UserScoreModel.countDocuments({
      totalPoints: { $gt: score.totalPoints },
    });
    currentRank = aheadCount + 1;
  }

  return {
    user,
    ranking: score
      ? {
          currentRank,
          previousRank: score.previousRank ?? currentRank,
          rankDelta:
            currentRank !== null
              ? (score.previousRank ?? currentRank) - currentRank
              : 0,
          totalPoints: score.totalPoints,
          weeklyPoints: score.weeklyPoints,
          breakdown: {
            ibadah: score.ibadahPoints,
            quran: score.quranPoints,
            dhikr: score.dhikrPoints,
            challenges: score.challengesPoints,
          },
          lastActivityAt: score.lastActivityAt ?? null,
        }
      : {
          currentRank: null,
          previousRank: null,
          rankDelta: 0,
          totalPoints: 0,
          weeklyPoints: 0,
          breakdown: { ibadah: 0, quran: 0, dhikr: 0, challenges: 0 },
          lastActivityAt: null,
        },
    progress: {
      prayer: {
        daysLogged: prayerDaysLogged,
        totalPrayersCompleted: prayerAgg[0]?.totalCompleted ?? 0,
        recentLogs: recentPrayers,
      },
      tasbih: {
        dailyGoal: tasbihStats?.dailyGoal ?? 1000,
        todayCount: tasbihStats?.todayCount ?? 0,
        totalCount: tasbihStats?.totalCount ?? 0,
        streakDays: tasbihStats?.streakDays ?? 0,
        lastActiveDate: tasbihStats?.lastActiveDate ?? null,
      },
      quran: {
        totalAyahsRead: readingProgress?.totalAyahsRead ?? 0,
        lastRead: readingProgress?.lastRead ?? null,
        bookmarksCount,
        notesCount,
        khatamPlans,
      },
      community: {
        postsCount: communityPostsCount,
        voiceRoomsJoinedCount,
      },
    },
  };
};

export const updateUserStatusService = async (
  actorId: string,
  userId: string,
  status: "active" | "suspended" | "banned",
) => {
  if (actorId === userId) {
    throw new CustomError(
      403,
      "Administrators cannot change their own account status",
      ERROR_CODES.FORBIDDEN,
    );
  }

  const target = await userModel
    .findOne({ _id: userId, isDeleted: false })
    .select("_id role")
    .lean();

  if (!target) {
    throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
  }

  if (target.role === "admin") {
    throw new CustomError(
      403,
      "Cannot change status of an administrator account",
      ERROR_CODES.FORBIDDEN,
    );
  }

  const update: Record<string, unknown> = { status };
  if (status !== "active") {
    update.refreshToken = []; // Revoke active sessions immediately
  }
  const updated = await userModel
    .findOneAndUpdate({ _id: userId, isDeleted: false }, { $set: update }, { new: true })
    .select("fullName email role status")
    .lean();

  return updated;
};

export const listAdminCommunityPostsService = async (query: {
  page?: number;
  limit?: number;
}) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 100);
  const filter = { isDeleted: false };

  const [items, total] = await Promise.all([
    CommunityPostModel.find(filter)
      .populate("author", "fullName username email phone avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CommunityPostModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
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
