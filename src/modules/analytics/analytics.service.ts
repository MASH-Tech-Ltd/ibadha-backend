import { Types } from "mongoose";
import { HadithProgressModel } from "../hadith/hadith.models";
import { PrayerLogModel } from "../prayer/prayer.models";
import { UserScoreModel } from "../ranking/ranking.models";
import { TasbihStatsModel } from "../tasbih/tasbih.models";
import { userModel } from "../user/user.models";
import { AnalyticsModuleName } from "./analytics.interface";
import { AnalyticsEventModel } from "./analytics.models";

export const trackEventService = async (
  userId: Types.ObjectId,
  payload: {
    module: AnalyticsModuleName;
    action: string;
    metadata?: Record<string, unknown>;
  },
) => {
  return AnalyticsEventModel.create({
    user: userId,
    module: payload.module,
    action: payload.action,
    metadata: payload.metadata,
  });
};

export const getMyAnalyticsSummaryService = async (userId: Types.ObjectId) => {
  const today = new Date().toISOString().slice(0, 10);

  const [tasbih, hadith, score, recentPrayerLogs] = await Promise.all([
    TasbihStatsModel.findOne({ user: userId }).lean(),
    HadithProgressModel.findOne({ user: userId }).lean(),
    UserScoreModel.findOne({ user: userId }).lean(),
    PrayerLogModel.find({ user: userId }).sort({ date: -1 }).limit(30).lean(),
  ]);

  let prayerStreak = 0;
  for (const log of recentPrayerLogs) {
    if (log.completedCount > 0) prayerStreak += 1;
    else break;
  }

  return {
    prayer: {
      streakDays: prayerStreak,
      todayCompleted:
        recentPrayerLogs[0]?.date === today ? recentPrayerLogs[0].completedCount : 0,
    },
    tasbih: {
      todayCount: tasbih?.todayDate === today ? tasbih.todayCount : 0,
      dailyGoal: tasbih?.dailyGoal ?? 1000,
      totalCount: tasbih?.totalCount ?? 0,
      streakDays: tasbih?.streakDays ?? 0,
    },
    hadith: {
      readToday: hadith?.lastReadDate === today ? hadith.readCountToday : 0,
      totalReadCount: hadith?.totalReadCount ?? 0,
      streakDays: hadith?.streakDays ?? 0,
    },
    ranking: {
      totalPoints: score?.totalPoints ?? 0,
      weeklyPoints: score?.weeklyPoints ?? 0,
    },
  };
};

export const getAdminAnalyticsSummaryService = async (days = 30) => {
  const now = new Date();
  const since = new Date(now.getTime() - days * 24 * 3600 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 3600 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000);

  const [dauUsers, wauUsers, mauUsers, newUsers, moduleBreakdown] = await Promise.all([
    AnalyticsEventModel.distinct("user", { createdAt: { $gte: oneDayAgo } }),
    AnalyticsEventModel.distinct("user", { createdAt: { $gte: sevenDaysAgo } }),
    AnalyticsEventModel.distinct("user", { createdAt: { $gte: since } }),
    userModel.countDocuments({ isDeleted: false, createdAt: { $gte: since } }),
    AnalyticsEventModel.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: "$module", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  return {
    windowDays: days,
    activeUsers: {
      dau: dauUsers.length,
      wau: wauUsers.length,
      mau: mauUsers.length,
    },
    newUsers,
    moduleUsage: moduleBreakdown.map((m) => ({
      module: m._id,
      events: m.count,
    })),
  };
};
