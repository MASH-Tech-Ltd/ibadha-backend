import { Types } from "mongoose";
import CustomError from "../../helpers/CustomError";
import { ERROR_CODES } from "../../config/constants";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import { cache } from "../../utils/cache";
import { isSlugDuplicateError } from "../../utils/slug";
import {
  HadithBookmarkModel,
  HadithCollectionModel,
  HadithModel,
  HadithNoteModel,
  HadithProgressModel,
} from "./hadith.models";

const todayIsoDate = (): string => new Date().toISOString().slice(0, 10);

const yesterdayIsoDate = (): string => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

export const listCollectionsService = async () => {
  const cacheKey = "hadith:collections";
  const cached = cache.get<unknown[]>(cacheKey);
  if (cached) return cached;

  const collections = await HadithCollectionModel.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .lean();

  // An empty list isn't cached, so collections seeded later show up at once.
  if (collections.length > 0) cache.set(cacheKey, collections, 3600);
  return collections;
};

export const listCollectionHadithsService = async (
  slug: string,
  query: { bookNumber?: number; grade?: string; page?: number; limit?: number },
) => {
  const collection = await HadithCollectionModel.findOne({ slug, isActive: true }).lean();
  if (!collection) {
    throw new CustomError(404, "Hadith collection not found", ERROR_CODES.NOT_FOUND);
  }

  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 100);
  const filter: Record<string, unknown> = { collectionSlug: slug, isActive: true };
  if (query.bookNumber) filter.bookNumber = query.bookNumber;
  if (query.grade) filter.grade = query.grade;

  const [items, total] = await Promise.all([
    HadithModel.find(filter).sort({ hadithNumber: 1 }).skip(skip).limit(limit).lean(),
    HadithModel.countDocuments(filter),
  ]);

  return {
    collection,
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
};

export const getHadithByIdService = async (hadithId: string) => {
  const hadith = await HadithModel.findOne({ _id: hadithId, isActive: true })
    .populate("collectionRef", "name arabicName slug author")
    .lean();
  if (!hadith) {
    throw new CustomError(404, "Hadith not found", ERROR_CODES.NOT_FOUND);
  }
  return hadith;
};

export const searchHadithsService = async (query: {
  q: string;
  collectionSlug?: string;
  grade?: string;
  page?: number;
  limit?: number;
}) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 50);
  const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(escaped, "i");

  const filter: Record<string, unknown> = {
    isActive: true,
    $or: [
      { "translations.en": regex },
      { "translations.bn": regex },
      { arabicText: regex },
      { reference: regex },
      { narrator: regex },
    ],
  };

  if (query.collectionSlug) filter.collectionSlug = query.collectionSlug;
  if (query.grade) filter.grade = query.grade;

  const [items, total] = await Promise.all([
    HadithModel.find(filter).sort({ hadithNumber: 1 }).skip(skip).limit(limit).lean(),
    HadithModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

export const getHadithOverviewService = async (userId: Types.ObjectId) => {
  const [collections, totalHadiths, bookmarksCount, progress] = await Promise.all([
    listCollectionsService(),
    HadithModel.countDocuments({ isActive: true }),
    HadithBookmarkModel.countDocuments({ user: userId }),
    HadithProgressModel.findOne({ user: userId })
      .populate("lastHadith", "collectionSlug hadithNumber reference arabicText translations")
      .populate("recentHadiths.hadith", "collectionSlug hadithNumber reference translations.en")
      .lean(),
  ]);

  const today = todayIsoDate();
  const readToday = progress?.lastReadDate === today ? progress.readCountToday : 0;

  return {
    stats: {
      totalHadiths,
      bookmarksCount,
      readToday,
      streakDays: progress?.streakDays ?? 0,
      totalReadCount: progress?.totalReadCount ?? 0,
    },
    collections,
    continueReading: progress?.lastHadith ?? null,
    recentlyRead: progress?.recentHadiths ?? [],
  };
};

export const markHadithReadService = async (
  userId: Types.ObjectId,
  hadithId: string,
) => {
  const hadith = await HadithModel.findOne({ _id: hadithId, isActive: true }).lean();
  if (!hadith) {
    throw new CustomError(404, "Hadith not found", ERROR_CODES.NOT_FOUND);
  }

  const today = todayIsoDate();
  const yesterday = yesterdayIsoDate();
  const existing = await HadithProgressModel.findOne({ user: userId });

  let streakDays = 1;
  let readCountToday = 1;

  if (existing) {
    if (existing.lastReadDate === today) {
      streakDays = Math.max(existing.streakDays, 1);
      readCountToday = existing.readCountToday + 1;
    } else if (existing.lastReadDate === yesterday) {
      streakDays = existing.streakDays + 1;
      readCountToday = 1;
    } else {
      streakDays = 1;
      readCountToday = 1;
    }
  }

  const recentFiltered = (existing?.recentHadiths ?? [])
    .filter((item) => item.hadith.toString() !== hadithId)
    .slice(0, 9);

  const updated = await HadithProgressModel.findOneAndUpdate(
    { user: userId },
    {
      $set: {
        lastCollectionSlug: hadith.collectionSlug,
        lastHadith: hadith._id,
        lastHadithNumber: hadith.hadithNumber,
        readCountToday,
        lastReadDate: today,
        streakDays,
        recentHadiths: [{ hadith: hadith._id, readAt: new Date() }, ...recentFiltered],
      },
      $inc: { totalReadCount: 1 },
    },
    { upsert: true, new: true },
  ).lean();

  return updated;
};

export const createHadithBookmarkService = async (
  userId: Types.ObjectId,
  payload: { hadithId: string; note?: string; tags: string[] },
) => {
  const exists = await HadithModel.exists({ _id: payload.hadithId, isActive: true });
  if (!exists) {
    throw new CustomError(404, "Hadith not found", ERROR_CODES.NOT_FOUND);
  }

  return HadithBookmarkModel.findOneAndUpdate(
    { user: userId, hadith: payload.hadithId },
    {
      $set: {
        ...(payload.note !== undefined ? { note: payload.note } : {}),
        tags: payload.tags,
      },
    },
    { upsert: true, new: true },
  )
    .populate("hadith")
    .lean();
};

export const listHadithBookmarksService = async (userId: Types.ObjectId) => {
  return HadithBookmarkModel.find({ user: userId })
    .sort({ updatedAt: -1 })
    .populate("hadith")
    .lean();
};

export const deleteHadithBookmarkService = async (
  userId: Types.ObjectId,
  hadithId: string,
) => {
  const deleted = await HadithBookmarkModel.findOneAndDelete({
    user: userId,
    hadith: hadithId,
  }).lean();
  if (!deleted) {
    throw new CustomError(404, "Hadith bookmark not found", ERROR_CODES.NOT_FOUND);
  }
  return deleted;
};

export const createHadithNoteService = async (
  userId: Types.ObjectId,
  payload: { hadithId: string; content: string; tags: string[] },
) => {
  const exists = await HadithModel.exists({ _id: payload.hadithId, isActive: true });
  if (!exists) {
    throw new CustomError(404, "Hadith not found", ERROR_CODES.NOT_FOUND);
  }
  return HadithNoteModel.create({
    user: userId,
    hadith: payload.hadithId,
    content: payload.content,
    tags: payload.tags,
  });
};

export const listHadithNotesService = async (userId: Types.ObjectId) => {
  const notes = await HadithNoteModel.find({ user: userId })
    .sort({ updatedAt: -1 })
    .populate("hadith", "collectionSlug hadithNumber reference translations.en")
    .lean();

  const tags = Array.from(new Set(notes.flatMap((n) => n.tags)));
  return { notes, tags };
};

export const updateHadithNoteService = async (
  userId: Types.ObjectId,
  noteId: string,
  payload: { content?: string; tags?: string[] },
) => {
  const updated = await HadithNoteModel.findOneAndUpdate(
    { _id: noteId, user: userId },
    { $set: payload },
    { new: true },
  ).lean();
  if (!updated) {
    throw new CustomError(404, "Hadith note not found", ERROR_CODES.NOT_FOUND);
  }
  return updated;
};

export const deleteHadithNoteService = async (userId: Types.ObjectId, noteId: string) => {
  const deleted = await HadithNoteModel.findOneAndDelete({
    _id: noteId,
    user: userId,
  }).lean();
  if (!deleted) {
    throw new CustomError(404, "Hadith note not found", ERROR_CODES.NOT_FOUND);
  }
  return deleted;
};

export const adminCreateCollectionService = async (payload: Record<string, unknown>) => {
  // The model's slug middleware normalises or generates the slug.
  let created;
  try {
    created = await HadithCollectionModel.create(payload);
  } catch (err) {
    if (isSlugDuplicateError(err)) {
      throw new CustomError(409, "Collection slug already exists", ERROR_CODES.CONFLICT);
    }
    throw err;
  }
  cache.del("hadith:collections");
  return created;
};

export const adminCreateHadithService = async (payload: Record<string, unknown>) => {
  const collection = await HadithCollectionModel.findOne({
    slug: payload.collectionSlug,
  });
  if (!collection) {
    throw new CustomError(404, "Hadith collection not found", ERROR_CODES.NOT_FOUND);
  }

  const created = await HadithModel.create({
    ...payload,
    collectionRef: collection._id,
  });

  await HadithCollectionModel.updateOne(
    { _id: collection._id },
    { $inc: { totalHadiths: 1 } },
  );
  cache.del("hadith:collections");
  return created;
};
