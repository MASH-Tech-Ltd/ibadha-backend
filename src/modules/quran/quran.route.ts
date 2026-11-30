import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import {
  validateParams,
  validateQuery,
  validateRequest,
} from "../../middleware/validateRequest.middleware";
import {
  adminEditAyah,
  createBookmark,
  createKhatamPlan,
  createNote,
  deleteBookmark,
  deleteKhatamPlan,
  deleteNote,
  getAyahByKey,
  getJuzAyahs,
  getOverview,
  getPageAyahs,
  getQuranMeta,
  getReadingProgress,
  getSurahAyahs,
  listBookmarks,
  listJuzs,
  listKhatamPlans,
  listNotes,
  listSurahs,
  searchQuran,
  updateKhatamPlan,
  updateNote,
  updateReadingProgress,
} from "./quran.controller";
import {
  adminEditAyahSchema,
  ayahKeyParamSchema,
  createBookmarkSchema,
  createKhatamPlanSchema,
  createNoteSchema,
  juzNumberParamSchema,
  listAyahsQuerySchema,
  listSurahsQuerySchema,
  pageNumberParamSchema,
  searchQuranQuerySchema,
  surahNumberParamSchema,
  updateKhatamPlanSchema,
  updateNoteSchema,
  updateProgressSchema,
} from "./quran.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const adminOnly = permission([ROLES.ADMIN]);

// Public: Surah list & surah detail + ayahs
router.get("/surahs", validateQuery(listSurahsQuerySchema), listSurahs);
router.get(
  "/surahs/:surahNumber/ayahs",
  validateParams(surahNumberParamSchema),
  validateQuery(listAyahsQuerySchema),
  getSurahAyahs,
);
// Public: Single ayah by key (e.g. 2:255)
router.get("/ayahs/:ayahKey", validateParams(ayahKeyParamSchema), getAyahByKey);
// Public: Juz list & Juz ayahs
router.get("/juz", listJuzs);
router.get(
  "/juz/:juzNumber/ayahs",
  validateParams(juzNumberParamSchema),
  validateQuery(listAyahsQuerySchema),
  getJuzAyahs,
);
// Public: Mushaf page ayahs, combined metadata & search
router.get("/pages/:pageNumber", validateParams(pageNumberParamSchema), getPageAyahs);
router.get("/meta", getQuranMeta);
router.get("/search", validateQuery(searchQuranQuerySchema), searchQuran);

// Authenticated (User + Admin): Quran home overview
router.get("/overview", authGuard, userOrAdmin, getOverview);

// Authenticated (User + Admin): Bookmarks CRUD
router.post("/bookmarks", authGuard, userOrAdmin, validateRequest(createBookmarkSchema), createBookmark);
router.get("/bookmarks", authGuard, userOrAdmin, listBookmarks);
router.delete("/bookmarks/:ayahKey", authGuard, userOrAdmin, validateParams(ayahKeyParamSchema), deleteBookmark);

// Authenticated (User + Admin): Notes CRUD (list also returns aggregated tags)
router.post("/notes", authGuard, userOrAdmin, validateRequest(createNoteSchema), createNote);
router.get("/notes", authGuard, userOrAdmin, listNotes);
router.patch("/notes/:noteId", authGuard, userOrAdmin, validateRequest(updateNoteSchema), updateNote);
router.delete("/notes/:noteId", authGuard, userOrAdmin, deleteNote);

// Authenticated (User + Admin): Reading progress (single ayahKey or surah range)
router.get("/progress", authGuard, userOrAdmin, getReadingProgress);
router.patch("/progress", authGuard, userOrAdmin, validateRequest(updateProgressSchema), updateReadingProgress);

// Authenticated (User + Admin): Khatam planner CRUD
router.post("/khatam", authGuard, userOrAdmin, validateRequest(createKhatamPlanSchema), createKhatamPlan);
router.get("/khatam", authGuard, userOrAdmin, listKhatamPlans);
router.patch("/khatam/:planId", authGuard, userOrAdmin, validateRequest(updateKhatamPlanSchema), updateKhatamPlan);
router.delete("/khatam/:planId", authGuard, userOrAdmin, deleteKhatamPlan);

// Admin Only: Audited ayah text / translation edit
router.patch(
  "/admin/ayahs/:ayahKey",
  authGuard,
  adminOnly,
  validateParams(ayahKeyParamSchema),
  validateRequest(adminEditAyahSchema),
  adminEditAyah,
);

export const quranRoute = router;
