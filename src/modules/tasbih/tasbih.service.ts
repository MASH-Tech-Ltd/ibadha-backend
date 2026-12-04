import { Types } from "mongoose";
import CustomError from "../../helpers/CustomError";
import { ERROR_CODES } from "../../config/constants";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import {
  TasbihHistoryModel,
  TasbihPresetModel,
  TasbihStatsModel,
} from "./tasbih.models";

const DEFAULT_PRESETS = [
  {
    arabicText: "سُبْحَانَ الله",
    transliteration: "SubhanAllah",
    translation: "Glory be to Allah",
    targetCount: 33,
    isSystem: true,
    sortOrder: 1,
  },
  {
    arabicText: "الْحَمْدُ لِلَّهِ",
    transliteration: "Alhamdulillah",
    translation: "All praise is due to Allah",
    targetCount: 33,
    isSystem: true,
    sortOrder: 2,
  },
  {
    arabicText: "اللهُ أَكْبَرُ",
    transliteration: "Allahu Akbar",
    translation: "Allah is the Greatest",
    targetCount: 34,
    isSystem: true,
    sortOrder: 3,
  },
  {
    arabicText: "أَسْتَغْفِرُ اللهَ",
    transliteration: "Astaghfirullah",
    translation: "I seek forgiveness from Allah",
    targetCount: 99,
    isSystem: true,
    sortOrder: 4,
  },
];

const todayIso = () => new Date().toISOString().slice(0, 10);
const yesterdayIso = () => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

export const getTasbihOverviewService = async (userId: Types.ObjectId) => {
  const systemCount = await TasbihPresetModel.countDocuments({ isSystem: true });
  if (systemCount === 0) {
    await TasbihPresetModel.insertMany(DEFAULT_PRESETS);
  }

  const [presets, stats] = await Promise.all([
    TasbihPresetModel.find({ $or: [{ isSystem: true }, { user: userId }] })
      .sort({ isSystem: -1, sortOrder: 1, createdAt: 1 })
      .lean(),
    TasbihStatsModel.findOne({ user: userId }).lean(),
  ]);

  const today = todayIso();
  const todayCount = stats?.todayDate === today ? stats.todayCount : 0;
  const dailyGoal = stats?.dailyGoal ?? 1000;

  return {
    presets,
    stats: {
      dailyGoal,
      todayCount,
      goalProgressPercent: Math.min(100, Math.round((todayCount / dailyGoal) * 100)),
      totalCount: stats?.totalCount ?? 0,
      streakDays: stats?.streakDays ?? 0,
    },
  };
};

export const createTasbihPresetService = async (
  userId: Types.ObjectId,
  payload: {
    arabicText: string;
    transliteration: string;
    translation?: string;
    targetCount: number;
  },
) => {
  return TasbihPresetModel.create({
    user: userId,
    ...payload,
    isSystem: false,
  });
};

export const deleteTasbihPresetService = async (
  userId: Types.ObjectId,
  presetId: string,
) => {
  const deleted = await TasbihPresetModel.findOneAndDelete({
    _id: presetId,
    user: userId,
    isSystem: false,
  }).lean();
  if (!deleted) {
    throw new CustomError(404, "Custom preset not found", ERROR_CODES.NOT_FOUND);
  }
  return deleted;
};

export const recordTasbihCountService = async (
  userId: Types.ObjectId,
  payload: {
    presetId?: string;
    dhikrName: string;
    arabicText?: string;
    delta: number;
    targetCount: number;
  },
) => {
  const today = todayIso();
  const yesterday = yesterdayIso();

  let stats = await TasbihStatsModel.findOne({ user: userId });
  if (!stats) {
    stats = await TasbihStatsModel.create({
      user: userId,
      dailyGoal: 1000,
      todayCount: 0,
      todayDate: today,
      totalCount: 0,
      streakDays: 0,
    });
  }

  const baseToday = stats.todayDate === today ? stats.todayCount : 0;
  const nextTodayCount = Math.max(0, baseToday + payload.delta);
  const nextTotalCount = Math.max(0, stats.totalCount + payload.delta);

  let streakDays = stats.streakDays;
  if (payload.delta > 0) {
    if (stats.lastActiveDate === today) {
      streakDays = Math.max(stats.streakDays, 1);
    } else if (stats.lastActiveDate === yesterday) {
      streakDays = stats.streakDays + 1;
    } else {
      streakDays = 1;
    }
    stats.lastActiveDate = today;
  }

  stats.todayCount = nextTodayCount;
  stats.todayDate = today;
  stats.totalCount = nextTotalCount;
  stats.streakDays = streakDays;
  await stats.save();

  const existingHistory = await TasbihHistoryModel.findOne({
    user: userId,
    date: today,
    dhikrName: payload.dhikrName,
  });

  const nextDhikrCount = Math.max(0, (existingHistory?.count ?? 0) + payload.delta);
  const completedRounds = Math.floor(nextDhikrCount / payload.targetCount);

  const history = await TasbihHistoryModel.findOneAndUpdate(
    { user: userId, date: today, dhikrName: payload.dhikrName },
    {
      $set: {
        ...(payload.presetId ? { presetId: payload.presetId } : {}),
        ...(payload.arabicText ? { arabicText: payload.arabicText } : {}),
        count: nextDhikrCount,
        targetCount: payload.targetCount,
        completedRounds,
      },
    },
    { upsert: true, new: true },
  ).lean();

  return {
    stats: {
      dailyGoal: stats.dailyGoal,
      todayCount: stats.todayCount,
      goalProgressPercent: Math.min(
        100,
        Math.round((stats.todayCount / stats.dailyGoal) * 100),
      ),
      totalCount: stats.totalCount,
      streakDays: stats.streakDays,
    },
    history,
  };
};

export const updateDailyGoalService = async (
  userId: Types.ObjectId,
  dailyGoal: number,
) => {
  return TasbihStatsModel.findOneAndUpdate(
    { user: userId },
    { $set: { dailyGoal } },
    { upsert: true, new: true },
  ).lean();
};

export const listTasbihHistoryService = async (
  userId: Types.ObjectId,
  page?: number,
  limit?: number,
) => {
  const p = paginationHelper(page, limit, 20, 100);
  const [items, total] = await Promise.all([
    TasbihHistoryModel.find({ user: userId })
      .sort({ date: -1, updatedAt: -1 })
      .skip(p.skip)
      .limit(p.limit)
      .lean(),
    TasbihHistoryModel.countDocuments({ user: userId }),
  ]);

  return { items, meta: buildPaginationMeta(p.page, p.limit, total) };
};
