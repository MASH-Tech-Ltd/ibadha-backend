import { Request, Response } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  adminCreateCollectionService,
  adminCreateHadithService,
  createHadithBookmarkService,
  createHadithNoteService,
  deleteHadithBookmarkService,
  deleteHadithNoteService,
  getHadithByIdService,
  getHadithOverviewService,
  listCollectionHadithsService,
  listCollectionsService,
  listHadithBookmarksService,
  listHadithNotesService,
  markHadithReadService,
  searchHadithsService,
  updateHadithNoteService,
} from "./hadith.service";

export const listCollections = asyncHandler(async (_req: Request, res: Response) => {
  const collections = await listCollectionsService();
  ApiResponse.sendSuccess(res, 200, "Hadith collections fetched", collections);
});

export const listCollectionHadiths = asyncHandler(async (req: Request, res: Response) => {
  const result = await listCollectionHadithsService(
    String(req.params.slug),
    req.query as Record<string, never>,
  );
  ApiResponse.sendSuccess(
    res,
    200,
    "Hadiths fetched",
    { collection: result.collection, hadiths: result.items },
    result.meta,
  );
});

export const getHadithById = asyncHandler(async (req: Request, res: Response) => {
  const hadith = await getHadithByIdService(String(req.params.hadithId));
  ApiResponse.sendSuccess(res, 200, "Hadith fetched", hadith);
});

const uid = (req: Request) => new Types.ObjectId(String(req.user!._id));

export const searchHadiths = asyncHandler(async (req: Request, res: Response) => {
  const result = await searchHadithsService(req.query as never);
  ApiResponse.sendSuccess(res, 200, "Hadith search results", result.items, result.meta);
});

export const getHadithOverview = asyncHandler(async (req: Request, res: Response) => {
  const overview = await getHadithOverviewService(uid(req));
  ApiResponse.sendSuccess(res, 200, "Hadith overview fetched", overview);
});

export const markHadithRead = asyncHandler(async (req: Request, res: Response) => {
  const progress = await markHadithReadService(uid(req), req.body.hadithId);
  ApiResponse.sendSuccess(res, 200, "Hadith reading progress updated", progress);
});

export const createHadithBookmark = asyncHandler(async (req: Request, res: Response) => {
  const bookmark = await createHadithBookmarkService(uid(req), req.body);
  ApiResponse.sendSuccess(res, 201, "Hadith bookmark saved", bookmark);
});

export const listHadithBookmarks = asyncHandler(async (req: Request, res: Response) => {
  const bookmarks = await listHadithBookmarksService(uid(req));
  ApiResponse.sendSuccess(res, 200, "Hadith bookmarks fetched", bookmarks);
});

export const deleteHadithBookmark = asyncHandler(async (req: Request, res: Response) => {
  await deleteHadithBookmarkService(uid(req), String(req.params.hadithId));
  ApiResponse.sendSuccess(res, 200, "Hadith bookmark deleted", null);
});

export const createHadithNote = asyncHandler(async (req: Request, res: Response) => {
  const note = await createHadithNoteService(uid(req), req.body);
  ApiResponse.sendSuccess(res, 201, "Hadith note created", note);
});

export const listHadithNotes = asyncHandler(async (req: Request, res: Response) => {
  const result = await listHadithNotesService(uid(req));
  ApiResponse.sendSuccess(res, 200, "Hadith notes fetched", result);
});

export const updateHadithNote = asyncHandler(async (req: Request, res: Response) => {
  const note = await updateHadithNoteService(
    uid(req),
    String(req.params.noteId),
    req.body,
  );
  ApiResponse.sendSuccess(res, 200, "Hadith note updated", note);
});

export const deleteHadithNote = asyncHandler(async (req: Request, res: Response) => {
  await deleteHadithNoteService(uid(req), String(req.params.noteId));
  ApiResponse.sendSuccess(res, 200, "Hadith note deleted", null);
});

export const adminCreateCollection = asyncHandler(async (req: Request, res: Response) => {
  const collection = await adminCreateCollectionService(req.body);
  ApiResponse.sendSuccess(res, 201, "Hadith collection created", collection);
});

export const adminCreateHadith = asyncHandler(async (req: Request, res: Response) => {
  const hadith = await adminCreateHadithService(req.body);
  ApiResponse.sendSuccess(res, 201, "Hadith created", hadith);
});
