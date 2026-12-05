import { Types } from "mongoose";
import CustomError from "../../helpers/CustomError";
import { deleteCloudinaryByUrl } from "../../helpers/cloudinary";
import { ERROR_CODES } from "../../config/constants";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import { cache } from "../../utils/cache";
import { isSlugDuplicateError } from "../../utils/slug";
import {
  AudioBookmarkModel,
  AudioProgressModel,
  ReciterModel,
  SurahAudioModel,
} from "./audioQuran.models";

export const listRecitersService = async (query: {
  search?: string;
  style?: string;
  featured?: boolean;
  page?: number;
  limit?: number;
}) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 100);
  const filter: Record<string, unknown> = { isActive: true };

  if (query.style) filter.style = query.style;
  if (query.featured !== undefined) filter.isFeatured = query.featured;
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: regex }, { arabicName: regex }, { country: regex }];
  }

  const [items, total] = await Promise.all([
    ReciterModel.find(filter)
      .sort({ isFeatured: -1, sortOrder: 1, name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ReciterModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

export const getReciterByIdService = async (reciterId: string) => {
  const reciter = await ReciterModel.findOne({ _id: reciterId, isActive: true }).lean();
  if (!reciter) {
    throw new CustomError(404, "Reciter not found", ERROR_CODES.NOT_FOUND);
  }
  return reciter;
};

export const listReciterSurahsService = async (reciterId: string) => {
  const cacheKey = `audio_quran:reciter:${reciterId}:surahs`;
  const cached = cache.get<unknown[]>(cacheKey);
  if (cached) return cached;

  const reciter = await ReciterModel.findOne({ _id: reciterId, isActive: true }).lean();
  if (!reciter) {
    throw new CustomError(404, "Reciter not found", ERROR_CODES.NOT_FOUND);
  }

  const tracks = await SurahAudioModel.find({ reciter: reciterId, isActive: true })
    .select("-ayahTimings")
    .sort({ surahNumber: 1 })
    .lean();

  cache.set(cacheKey, tracks, 1800);
  return tracks;
};

export const getSurahAudioService = async (reciterId: string, surahNumber: number) => {
  const track = await SurahAudioModel.findOne({
    reciter: reciterId,
    surahNumber,
    isActive: true,
  })
    .populate("reciter", "name arabicName slug avatarUrl style bitrate")
    .lean();

  if (!track) {
    throw new CustomError(404, "Audio track not found", ERROR_CODES.NOT_FOUND);
  }

  return track;
};

export const getAudioOverviewService = async (userId: Types.ObjectId) => {
  const [continueListening, lastPlayed, featuredReciters] = await Promise.all([
    AudioProgressModel.findOne({ user: userId, isCompleted: false })
      .sort({ lastPlayedAt: -1 })
      .populate("reciter", "name arabicName avatarUrl style")
      .lean(),
    AudioProgressModel.find({ user: userId })
      .sort({ lastPlayedAt: -1 })
      .limit(10)
      .populate("reciter", "name arabicName avatarUrl style")
      .lean(),
    ReciterModel.find({ isActive: true })
      .sort({ isFeatured: -1, sortOrder: 1 })
      .limit(10)
      .lean(),
  ]);

  return {
    continueListening: continueListening ?? lastPlayed[0] ?? null,
    featuredReciters,
    lastPlayed,
  };
};

export const getAudioProgressService = async (
  userId: Types.ObjectId,
  page?: number,
  limit?: number,
) => {
  const p = paginationHelper(page, limit, 20, 100);
  const [items, total] = await Promise.all([
    AudioProgressModel.find({ user: userId })
      .sort({ lastPlayedAt: -1 })
      .skip(p.skip)
      .limit(p.limit)
      .populate("reciter", "name arabicName avatarUrl style")
      .lean(),
    AudioProgressModel.countDocuments({ user: userId }),
  ]);

  return { items, meta: buildPaginationMeta(p.page, p.limit, total) };
};

export const updateAudioProgressService = async (
  userId: Types.ObjectId,
  payload: {
    reciterId: string;
    surahNumber: number;
    positionSeconds: number;
    durationSeconds: number;
  },
) => {
  const reciterExists = await ReciterModel.exists({ _id: payload.reciterId, isActive: true });
  if (!reciterExists) {
    throw new CustomError(404, "Reciter not found", ERROR_CODES.NOT_FOUND);
  }

  const clampedPosition = Math.min(payload.positionSeconds, payload.durationSeconds);
  const progressPercent = Math.min(
    100,
    Math.round((clampedPosition / payload.durationSeconds) * 100),
  );
  const isCompleted = progressPercent >= 98;

  const progress = await AudioProgressModel.findOneAndUpdate(
    {
      user: userId,
      reciter: payload.reciterId,
      surahNumber: payload.surahNumber,
    },
    {
      $set: {
        positionSeconds: clampedPosition,
        durationSeconds: payload.durationSeconds,
        progressPercent,
        isCompleted,
        lastPlayedAt: new Date(),
      },
    },
    { upsert: true, new: true },
  )
    .populate("reciter", "name arabicName avatarUrl style")
    .lean();

  return progress;
};

export const createAudioBookmarkService = async (
  userId: Types.ObjectId,
  payload: {
    reciterId: string;
    surahNumber: number;
    positionSeconds: number;
    note?: string;
  },
) => {
  const reciterExists = await ReciterModel.exists({ _id: payload.reciterId, isActive: true });
  if (!reciterExists) {
    throw new CustomError(404, "Reciter not found", ERROR_CODES.NOT_FOUND);
  }

  const bookmark = await AudioBookmarkModel.findOneAndUpdate(
    {
      user: userId,
      reciter: payload.reciterId,
      surahNumber: payload.surahNumber,
    },
    {
      $set: {
        positionSeconds: payload.positionSeconds,
        ...(payload.note !== undefined ? { note: payload.note } : {}),
      },
    },
    { upsert: true, new: true },
  )
    .populate("reciter", "name arabicName avatarUrl")
    .lean();

  return bookmark;
};

export const listAudioBookmarksService = async (userId: Types.ObjectId) => {
  return AudioBookmarkModel.find({ user: userId })
    .sort({ updatedAt: -1 })
    .populate("reciter", "name arabicName avatarUrl")
    .lean();
};

export const deleteAudioBookmarkService = async (
  userId: Types.ObjectId,
  bookmarkId: string,
) => {
  const deleted = await AudioBookmarkModel.findOneAndDelete({
    _id: bookmarkId,
    user: userId,
  }).lean();

  if (!deleted) {
    throw new CustomError(404, "Audio bookmark not found", ERROR_CODES.NOT_FOUND);
  }
  return deleted;
};

export const createReciterService = async (payload: Record<string, unknown>) => {
  // The model's slug middleware normalises or generates the slug.
  try {
    return await ReciterModel.create(payload);
  } catch (err) {
    if (isSlugDuplicateError(err)) {
      throw new CustomError(409, "Reciter slug already exists", ERROR_CODES.CONFLICT);
    }
    throw err;
  }
};

export const updateReciterService = async (
  reciterId: string,
  payload: Record<string, unknown>,
) => {
  const existing = await ReciterModel.findById(reciterId).select("avatarUrl").lean();
  if (!existing) {
    throw new CustomError(404, "Reciter not found", ERROR_CODES.NOT_FOUND);
  }

  // The model's slug middleware normalises a new slug; renaming keeps it.
  let updated;
  try {
    updated = await ReciterModel.findByIdAndUpdate(
      reciterId,
      { $set: payload },
      { new: true },
    ).lean();
  } catch (err) {
    if (isSlugDuplicateError(err)) {
      throw new CustomError(409, "Reciter slug already exists", ERROR_CODES.CONFLICT);
    }
    throw err;
  }
  if (!updated) {
    throw new CustomError(404, "Reciter not found", ERROR_CODES.NOT_FOUND);
  }
  if (
    typeof payload.avatarUrl === "string" &&
    existing.avatarUrl &&
    payload.avatarUrl !== existing.avatarUrl
  ) {
    await deleteCloudinaryByUrl(existing.avatarUrl, "image");
  }
  cache.del(`audio_quran:reciter:${reciterId}:surahs`);
  return updated;
};

export const upsertSurahAudioService = async (payload: {
  reciterId: string;
  surahNumber: number;
  surahName: string;
  arabicName?: string;
  durationSeconds: number;
  audioUrl: string;
  fileSizeBytes?: number;
  ayahTimings: Array<{ ayahNumber: number; startMs: number; endMs: number }>;
}) => {
  const reciterExists = await ReciterModel.exists({ _id: payload.reciterId });
  if (!reciterExists) {
    throw new CustomError(404, "Reciter not found", ERROR_CODES.NOT_FOUND);
  }

  const existingTrack = await SurahAudioModel.findOne({
    reciter: payload.reciterId,
    surahNumber: payload.surahNumber,
  })
    .select("audioUrl")
    .lean();

  const track = await SurahAudioModel.findOneAndUpdate(
    { reciter: payload.reciterId, surahNumber: payload.surahNumber },
    {
      $set: {
        surahName: payload.surahName,
        arabicName: payload.arabicName,
        durationSeconds: payload.durationSeconds,
        audioUrl: payload.audioUrl,
        fileSizeBytes: payload.fileSizeBytes,
        ayahTimings: payload.ayahTimings,
        isActive: true,
      },
    },
    { upsert: true, new: true },
  ).lean();

  if (existingTrack?.audioUrl && existingTrack.audioUrl !== payload.audioUrl) {
    await deleteCloudinaryByUrl(existingTrack.audioUrl, "video");
  }

  cache.del(`audio_quran:reciter:${payload.reciterId}:surahs`);
  return track;
};

export const deleteReciterService = async (reciterId: string) => {
  const reciter = await ReciterModel.findById(reciterId).select("avatarUrl").lean();
  if (!reciter) {
    throw new CustomError(404, "Reciter not found", ERROR_CODES.NOT_FOUND);
  }

  const tracks = await SurahAudioModel.find({ reciter: reciterId })
    .select("audioUrl")
    .lean();

  if (reciter.avatarUrl) {
    await deleteCloudinaryByUrl(reciter.avatarUrl, "image");
  }
  for (const t of tracks) {
    if (t.audioUrl) {
      await deleteCloudinaryByUrl(t.audioUrl, "video");
    }
  }

  await Promise.all([
    SurahAudioModel.deleteMany({ reciter: reciterId }),
    ReciterModel.deleteOne({ _id: reciterId }),
  ]);

  cache.del(`audio_quran:reciter:${reciterId}:surahs`);
  return reciter;
};

export const deleteSurahAudioService = async (trackId: string) => {
  const track = await SurahAudioModel.findByIdAndDelete(trackId).lean();
  if (!track) {
    throw new CustomError(404, "Audio track not found", ERROR_CODES.NOT_FOUND);
  }

  if (track.audioUrl) {
    await deleteCloudinaryByUrl(track.audioUrl, "video");
  }

  cache.del(`audio_quran:reciter:${track.reciter.toString()}:surahs`);
  return track;
};
