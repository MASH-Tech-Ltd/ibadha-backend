import crypto from "crypto";
import { Request, Response } from "express";
import ApiResponse from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { quranService } from "./quran.service";

// Attach ETag and Cache-Control headers for static Quran endpoints
const setStaticCacheHeaders = (res: Response, data: unknown): void => {
  const etag = `"${crypto.createHash("md5").update(JSON.stringify(data)).digest("hex")}"`;
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.setHeader("ETag", etag);
};

// List all surahs (filterable by Makki/Madani)
export const listSurahs = asyncHandler(async (req: Request, res: Response) => {
  const result = await quranService.listSurahs(
    req.query.revelationType as "makki" | "madani" | undefined,
    req.query.page as number | undefined,
    req.query.limit as number | undefined,
  );
  setStaticCacheHeaders(res, result);
  ApiResponse.sendSuccess(res, 200, "Surahs retrieved", result.items, result.meta as any);
});

// Get surah metadata + paginated ayahs with optional translation/tafsir
export const getSurahAyahs = asyncHandler(async (req: Request, res: Response) => {
  const surahNumber = Number(req.params.surahNumber);
  const [surah, result] = await Promise.all([
    quranService.getSurahDetail(surahNumber),
    quranService.getSurahAyahs(surahNumber, {
      translation: req.query.translation as string | undefined,
      tafsir: req.query.tafsir as string | undefined,
      transliteration: req.query.transliteration === "true",
      page: req.query.page as number | undefined,
      limit: req.query.limit as number | undefined,
    }),
  ]);
  ApiResponse.sendSuccess(res, 200, "Surah ayahs retrieved", { surah, ayahs: result.items }, result.meta);
});

// Get a single ayah by ayahKey (e.g. "2:255")
export const getAyahByKey = asyncHandler(async (req: Request, res: Response) => {
  const ayah = await quranService.getAyahByKey(
    String(req.params.ayahKey),
    req.query.translation as string | undefined,
    req.query.tafsir as string | undefined,
  );
  ApiResponse.sendSuccess(res, 200, "Ayah retrieved", { ayah });
});

// List all 30 Juzs
export const listJuzs = asyncHandler(async (_req: Request, res: Response) => {
  const juzs = await quranService.listJuzs();
  setStaticCacheHeaders(res, juzs);
  ApiResponse.sendSuccess(res, 200, "Juz list retrieved", { juzs });
});

// Get paginated ayahs for a specific Juz
export const getJuzAyahs = asyncHandler(async (req: Request, res: Response) => {
  const result = await quranService.getJuzAyahs(
    Number(req.params.juzNumber),
    req.query.translation as string | undefined,
    req.query.page as number | undefined,
    req.query.limit as number | undefined,
  );
  ApiResponse.sendSuccess(res, 200, "Juz ayahs retrieved", result.items, result.meta);
});

// Get ayahs on a Mushaf page (1..604)
export const getPageAyahs = asyncHandler(async (req: Request, res: Response) => {
  const ayahs = await quranService.getPageAyahs(
    Number(req.params.pageNumber),
    req.query.translation as string | undefined,
  );
  ApiResponse.sendSuccess(res, 200, "Page ayahs retrieved", { ayahs });
});

// Get combined Quran metadata (categories, translations, tafsirs, dataset version)
export const getQuranMeta = asyncHandler(async (_req: Request, res: Response) => {
  const [categories, translations, tafsirs, datasetVersion] = await Promise.all([
    quranService.getCategories(),
    quranService.listTranslations(),
    quranService.listTafsirs(),
    quranService.getDatasetVersion(),
  ]);
  const metaPayload = { categories, translations, tafsirs, datasetVersion };
  setStaticCacheHeaders(res, metaPayload);
  ApiResponse.sendSuccess(res, 200, "Quran metadata retrieved", metaPayload);
});

// Search Quran across Arabic text or translations
export const searchQuran = asyncHandler(async (req: Request, res: Response) => {
  const result = await quranService.search(
    String(req.query.q),
    req.query.translationId as string | undefined,
    req.query.page as number | undefined,
    req.query.limit as number | undefined,
  );
  ApiResponse.sendSuccess(
    res,
    200,
    "Search results retrieved",
    result.items,
    { ...result.meta, mode: result.mode },
  );
});

// Get Quran home overview (continue reading + recent reads + categories)
export const getOverview = asyncHandler(async (req: Request, res: Response) => {
  const overview = await quranService.getOverview(req.user!._id.toString());
  ApiResponse.sendSuccess(res, 200, "Quran overview retrieved", overview);
});

// Create or update a bookmark with tags
export const createBookmark = asyncHandler(async (req: Request, res: Response) => {
  const bookmark = await quranService.createBookmark(
    req.user!._id.toString(),
    req.body.ayahKey,
    req.body.tags,
  );
  ApiResponse.sendSuccess(res, 201, "Bookmark saved", { bookmark });
});

// List user bookmarks
export const listBookmarks = asyncHandler(async (req: Request, res: Response) => {
  const result = await quranService.listBookmarks(
    req.user!._id.toString(),
    req.query.tag as string | undefined,
    req.query.page as number | undefined,
    req.query.limit as number | undefined,
  );
  ApiResponse.sendSuccess(res, 200, "Bookmarks retrieved", result.items, result.meta);
});

// Delete bookmark by ayahKey
export const deleteBookmark = asyncHandler(async (req: Request, res: Response) => {
  await quranService.deleteBookmark(req.user!._id.toString(), String(req.params.ayahKey));
  ApiResponse.sendSuccess(res, 200, "Bookmark deleted");
});

// Create a study note on an ayah
export const createNote = asyncHandler(async (req: Request, res: Response) => {
  const note = await quranService.createNote(req.user!._id.toString(), req.body);
  ApiResponse.sendSuccess(res, 201, "Note created", { note });
});

// List user notes and aggregated tags
export const listNotes = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id.toString();
  const [result, tags] = await Promise.all([
    quranService.listNotes(
      userId,
      req.query.tag as string | undefined,
      req.query.page as number | undefined,
      req.query.limit as number | undefined,
    ),
    quranService.listUserTags(userId),
  ]);
  ApiResponse.sendSuccess(res, 200, "Notes retrieved", { notes: result.items, tags }, result.meta);
});

// Update an existing user note
export const updateNote = asyncHandler(async (req: Request, res: Response) => {
  const note = await quranService.updateNote(
    req.user!._id.toString(),
    String(req.params.noteId),
    req.body,
  );
  ApiResponse.sendSuccess(res, 200, "Note updated", { note });
});

// Delete a user note
export const deleteNote = asyncHandler(async (req: Request, res: Response) => {
  await quranService.deleteNote(req.user!._id.toString(), String(req.params.noteId));
  ApiResponse.sendSuccess(res, 200, "Note deleted");
});

// Get user's reading progress
export const getReadingProgress = asyncHandler(async (req: Request, res: Response) => {
  const progress = await quranService.getReadingProgress(req.user!._id.toString());
  ApiResponse.sendSuccess(res, 200, "Reading progress retrieved", { progress });
});

// Update reading progress (single ayahKey or surah range)
export const updateReadingProgress = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id.toString();
  const progress = req.body.ayahKey
    ? await quranService.updateLastRead(userId, req.body.ayahKey)
    : await quranService.markReadRange(userId, {
        surahNumber: req.body.surahNumber,
        fromAyah: req.body.fromAyah,
        toAyah: req.body.toAyah,
      });
  ApiResponse.sendSuccess(res, 200, "Reading progress updated", { progress });
});

// Create a Khatam reading plan
export const createKhatamPlan = asyncHandler(async (req: Request, res: Response) => {
  const plan = await quranService.createKhatamPlan(req.user!._id.toString(), req.body);
  ApiResponse.sendSuccess(res, 201, "Khatam plan created", { plan });
});

// List user's Khatam reading plans
export const listKhatamPlans = asyncHandler(async (req: Request, res: Response) => {
  const plans = await quranService.listKhatamPlans(req.user!._id.toString());
  ApiResponse.sendSuccess(res, 200, "Khatam plans retrieved", { plans });
});

// Update a Khatam reading plan
export const updateKhatamPlan = asyncHandler(async (req: Request, res: Response) => {
  const plan = await quranService.updateKhatamPlan(
    req.user!._id.toString(),
    String(req.params.planId),
    req.body,
  );
  ApiResponse.sendSuccess(res, 200, "Khatam plan updated", { plan });
});

// Delete a Khatam reading plan
export const deleteKhatamPlan = asyncHandler(async (req: Request, res: Response) => {
  await quranService.deleteKhatamPlan(req.user!._id.toString(), String(req.params.planId));
  ApiResponse.sendSuccess(res, 200, "Khatam plan deleted");
});

// Admin: edit ayah text or translation with audit log
export const adminEditAyah = asyncHandler(async (req: Request, res: Response) => {
  const result = await quranService.adminEditAyah(
    req.user!._id.toString(),
    String(req.params.ayahKey),
    req.body,
  );
  ApiResponse.sendSuccess(res, 200, "Ayah updated and audited", result);
});
