import { Request, Response } from "express";
import { Types } from "mongoose";
import { ERROR_CODES } from "../../config/constants";
import CustomError from "../../helpers/CustomError";
import {
  deleteCloudinary,
  uploadAudioCloudinary,
  uploadAvatarCloudinary,
} from "../../helpers/cloudinary";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  createAudioBookmarkService,
  createReciterService,
  deleteAudioBookmarkService,
  deleteReciterService,
  deleteSurahAudioService,
  getAudioOverviewService,
  getAudioProgressService,
  getReciterByIdService,
  getSurahAudioService,
  listAudioBookmarksService,
  listRecitersService,
  listReciterSurahsService,
  updateAudioProgressService,
  updateReciterService,
  upsertSurahAudioService,
} from "./audioQuran.service";

export const listReciters = asyncHandler(async (req: Request, res: Response) => {
  const result = await listRecitersService(req.query as Record<string, never>);
  ApiResponse.sendSuccess(res, 200, "Reciters fetched", result.items, result.meta);
});

export const getReciterById = asyncHandler(async (req: Request, res: Response) => {
  const reciter = await getReciterByIdService(String(req.params.reciterId));
  ApiResponse.sendSuccess(res, 200, "Reciter fetched", reciter);
});

export const listReciterSurahs = asyncHandler(async (req: Request, res: Response) => {
  const tracks = await listReciterSurahsService(String(req.params.reciterId));
  ApiResponse.sendSuccess(res, 200, "Reciter surah audio list fetched", tracks);
});

export const getSurahAudio = asyncHandler(async (req: Request, res: Response) => {
  const track = await getSurahAudioService(
    String(req.params.reciterId),
    Number(req.params.surahNumber),
  );
  ApiResponse.sendSuccess(res, 200, "Surah audio fetched", track);
});

export const getAudioOverview = asyncHandler(async (req: Request, res: Response) => {
  const overview = await getAudioOverviewService(new Types.ObjectId(String(req.user!._id)));
  ApiResponse.sendSuccess(res, 200, "Audio Quran overview fetched", overview);
});

export const getAudioProgress = asyncHandler(async (req: Request, res: Response) => {
  const result = await getAudioProgressService(
    new Types.ObjectId(String(req.user!._id)),
    Number(req.query.page) || 1,
    Number(req.query.limit) || 20,
  );
  ApiResponse.sendSuccess(res, 200, "Audio progress fetched", result.items, result.meta);
});

export const updateAudioProgress = asyncHandler(async (req: Request, res: Response) => {
  const progress = await updateAudioProgressService(
    new Types.ObjectId(String(req.user!._id)),
    req.body,
  );
  ApiResponse.sendSuccess(res, 200, "Audio progress updated", progress);
});

export const createAudioBookmark = asyncHandler(async (req: Request, res: Response) => {
  const bookmark = await createAudioBookmarkService(
    new Types.ObjectId(String(req.user!._id)),
    req.body,
  );
  ApiResponse.sendSuccess(res, 201, "Audio bookmark saved", bookmark);
});

export const listAudioBookmarks = asyncHandler(async (req: Request, res: Response) => {
  const bookmarks = await listAudioBookmarksService(new Types.ObjectId(String(req.user!._id)));
  ApiResponse.sendSuccess(res, 200, "Audio bookmarks fetched", bookmarks);
});

export const deleteAudioBookmark = asyncHandler(async (req: Request, res: Response) => {
  await deleteAudioBookmarkService(
    new Types.ObjectId(String(req.user!._id)),
    String(req.params.bookmarkId),
  );
  ApiResponse.sendSuccess(res, 200, "Audio bookmark deleted", null);
});

export const adminCreateReciter = asyncHandler(async (req: Request, res: Response) => {
  const payload = { ...req.body };
  if (req.file?.path) {
    const uploaded = await uploadAvatarCloudinary(req.file.path);
    payload.avatarUrl = uploaded.secure_url;
  }
  const reciter = await createReciterService(payload);
  ApiResponse.sendSuccess(res, 201, "Reciter created", reciter);
});

export const adminUpdateReciter = asyncHandler(async (req: Request, res: Response) => {
  const payload = { ...req.body };
  if (req.file?.path) {
    const uploaded = await uploadAvatarCloudinary(req.file.path);
    payload.avatarUrl = uploaded.secure_url;
  }
  const reciter = await updateReciterService(String(req.params.reciterId), payload);
  ApiResponse.sendSuccess(res, 200, "Reciter updated", reciter);
});

export const adminUpsertSurahAudio = asyncHandler(async (req: Request, res: Response) => {
  const payload = { ...req.body };
  let uploadedPublicId: string | undefined;

  if (req.file?.path) {
    const uploaded = await uploadAudioCloudinary(req.file.path);
    uploadedPublicId = uploaded.public_id;
    payload.audioUrl = uploaded.secure_url;
    payload.fileSizeBytes = uploaded.bytes ?? req.file.size;
    if (uploaded.durationSeconds) {
      payload.durationSeconds = uploaded.durationSeconds;
    }
  }

  if (!payload.audioUrl) {
    throw new CustomError(
      400,
      "Either an audio file or audioUrl is required",
      ERROR_CODES.VALIDATION_ERROR,
    );
  }

  try {
    const track = await upsertSurahAudioService(payload);
    ApiResponse.sendSuccess(res, 200, "Surah audio saved", track);
  } catch (err) {
    if (uploadedPublicId) {
      await deleteCloudinary(uploadedPublicId, "video");
    }
    throw err;
  }
});

export const adminUploadAudio = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file?.path) {
    throw new CustomError(400, "Audio file is required", ERROR_CODES.BAD_REQUEST);
  }
  const uploaded = await uploadAudioCloudinary(req.file.path);
  ApiResponse.sendSuccess(res, 201, "Audio uploaded to Cloudinary", {
    audioUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
    durationSeconds: uploaded.durationSeconds,
    fileSizeBytes: uploaded.bytes ?? req.file.size,
  });
});

export const adminUploadReciterAvatar = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file?.path) {
    throw new CustomError(400, "Avatar image file is required", ERROR_CODES.BAD_REQUEST);
  }
  const uploaded = await uploadAvatarCloudinary(req.file.path);
  ApiResponse.sendSuccess(res, 201, "Reciter avatar uploaded to Cloudinary", {
    avatarUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
  });
});

export const adminDeleteReciter = asyncHandler(async (req: Request, res: Response) => {
  await deleteReciterService(String(req.params.reciterId));
  ApiResponse.sendSuccess(res, 200, "Reciter deleted", null);
});

export const adminDeleteSurahAudio = asyncHandler(async (req: Request, res: Response) => {
  await deleteSurahAudioService(String(req.params.trackId));
  ApiResponse.sendSuccess(res, 200, "Surah audio track deleted", null);
});
