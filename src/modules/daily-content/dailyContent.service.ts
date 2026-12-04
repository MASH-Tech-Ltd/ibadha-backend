import CustomError from "../../helpers/CustomError";
import { ERROR_CODES } from "../../config/constants";
import { cache } from "../../utils/cache";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import { DailyContentType } from "./dailyContent.interface";
import { DailyContentModel } from "./dailyContent.models";

const FALLBACK_DAILY = {
  verse: {
    type: "verse",
    arabicText: "إِنَّ مَعَ الْعُسْرِ يُسْرًا",
    translations: {
      en: "Indeed, with hardship [will be] ease.",
      bn: "নিশ্চয়ই কষ্টের সাথে স্বস্তি রয়েছে।",
    },
    reference: "Quran 94:6",
  },
  hadith: {
    type: "hadith",
    arabicText: "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ",
    translations: {
      en: "Actions are judged by intentions.",
      bn: "সকল কাজ নিয়তের ওপর নির্ভরশীল।",
    },
    reference: "Sahih Bukhari 1",
  },
  reminder: {
    type: "reminder",
    translations: {
      en: "And establish prayer for my remembrance.",
      bn: "এবং আমার স্মরণার্থে সালাত কায়েম করো।",
    },
    reference: "Quran 20:14",
  },
  quote: {
    type: "quote",
    translations: {
      en: "The best of people are those that bring most benefit to others.",
      bn: "সর্বোত্তম মানুষ সে-ই, যে অন্যের সবচেয়ে বেশি উপকার করে।",
    },
    reference: "Prophet Muhammad (SAW)",
  },
};

const pickForType = async (type: DailyContentType, today: string) => {
  const scheduled = await DailyContentModel.findOne({
    type,
    scheduledDate: today,
    isActive: true,
  }).lean();
  if (scheduled) return scheduled;

  const pool = await DailyContentModel.find({ type, isActive: true })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  if (pool.length === 0) return FALLBACK_DAILY[type];
  const dayIndex = Math.floor(Date.now() / 86_400_000) % pool.length;
  return pool[dayIndex];
};

export const getTodayDailyContentService = async () => {
  const today = new Date().toISOString().slice(0, 10);
  const cacheKey = `daily_content:${today}`;
  const cached = cache.get<Record<string, unknown>>(cacheKey);
  if (cached) return cached;

  const [verse, hadith, reminder, quote] = await Promise.all([
    pickForType("verse", today),
    pickForType("hadith", today),
    pickForType("reminder", today),
    pickForType("quote", today),
  ]);

  const payload = { date: today, verse, hadith, reminder, quote };
  cache.set(cacheKey, payload, 1800);
  return payload;
};

export const listDailyContentService = async (query: {
  type?: DailyContentType;
  page?: number;
  limit?: number;
}) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 50);
  const filter: Record<string, unknown> = { isActive: true };
  if (query.type) filter.type = query.type;

  const [items, total] = await Promise.all([
    DailyContentModel.find(filter)
      .sort({ scheduledDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    DailyContentModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

export const adminCreateDailyContentService = async (payload: Record<string, unknown>) => {
  const created = await DailyContentModel.create(payload);
  cache.del(`daily_content:${new Date().toISOString().slice(0, 10)}`);
  return created;
};

export const adminUpdateDailyContentService = async (
  contentId: string,
  payload: Record<string, unknown>,
) => {
  const updated = await DailyContentModel.findByIdAndUpdate(
    contentId,
    { $set: payload },
    { new: true },
  ).lean();
  if (!updated) {
    throw new CustomError(404, "Daily content not found", ERROR_CODES.NOT_FOUND);
  }
  cache.del(`daily_content:${new Date().toISOString().slice(0, 10)}`);
  return updated;
};

export const adminDeleteDailyContentService = async (contentId: string) => {
  const deleted = await DailyContentModel.findByIdAndDelete(contentId).lean();
  if (!deleted) {
    throw new CustomError(404, "Daily content not found", ERROR_CODES.NOT_FOUND);
  }
  cache.del(`daily_content:${new Date().toISOString().slice(0, 10)}`);
  return deleted;
};
