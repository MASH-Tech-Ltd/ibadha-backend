import { Request, Response } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  createAudioBookmarkService,
  createReciterService,
  deleteAudioBookmarkService,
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
  const reciter = await createReciterService(req.body);
  ApiResponse.sendSuccess(res, 201, "Reciter created", reciter);
});

export const adminUpdateReciter = asyncHandler(async (req: Request, res: Response) => {
  const reciter = await updateReciterService(String(req.params.reciterId), req.body);
  ApiResponse.sendSuccess(res, 200, "Reciter updated", reciter);
});

export const adminUpsertSurahAudio = asyncHandler(async (req: Request, res: Response) => {
  const track = await upsertSurahAudioService(req.body);
  ApiResponse.sendSuccess(res, 200, "Surah audio saved", track);
});
