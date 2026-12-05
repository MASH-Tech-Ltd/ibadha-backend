import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import { rateLimiter } from "../../middleware/rateLimiter.middleware";
import {
  validateParams,
  validateQuery,
  validateRequest,
} from "../../middleware/validateRequest.middleware";
import {
  uploadAudioSingle,
  uploadSingle,
} from "../../middleware/multer.middleware";
import {
  adminCreateReciter,
  adminDeleteReciter,
  adminDeleteSurahAudio,
  adminUpdateReciter,
  adminUploadAudio,
  adminUploadReciterAvatar,
  adminUpsertSurahAudio,
  createAudioBookmark,
  deleteAudioBookmark,
  getAudioOverview,
  getAudioProgress,
  getReciterById,
  getSurahAudio,
  listAudioBookmarks,
  listReciters,
  listReciterSurahs,
  updateAudioProgress,
} from "./audioQuran.controller";
import {
  bookmarkIdParamSchema,
  createAudioBookmarkSchema,
  createReciterSchema,
  listRecitersQuerySchema,
  reciterIdParamSchema,
  reciterSurahParamSchema,
  trackIdParamSchema,
  updateAudioProgressSchema,
  updateReciterSchema,
  upsertSurahAudioSchema,
} from "./audioQuran.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const adminOnly = permission([ROLES.ADMIN]);
const writeLimiter = rateLimiter(15, 120, "Too many audio updates", "audio-write:");

// Public
router.get("/reciters", validateQuery(listRecitersQuerySchema), listReciters);
router.get("/reciters/:reciterId", validateParams(reciterIdParamSchema), getReciterById);
router.get("/reciters/:reciterId/surahs", validateParams(reciterIdParamSchema), listReciterSurahs);
router.get(
  "/reciters/:reciterId/surahs/:surahNumber",
  validateParams(reciterSurahParamSchema),
  getSurahAudio,
);

// Authenticated
router.get("/overview", authGuard, userOrAdmin, getAudioOverview);
router.get("/progress", authGuard, userOrAdmin, getAudioProgress);
router.patch(
  "/progress",
  authGuard,
  userOrAdmin,
  writeLimiter,
  validateRequest(updateAudioProgressSchema),
  updateAudioProgress,
);
router.post(
  "/bookmarks",
  authGuard,
  userOrAdmin,
  writeLimiter,
  validateRequest(createAudioBookmarkSchema),
  createAudioBookmark,
);
router.get("/bookmarks", authGuard, userOrAdmin, listAudioBookmarks);
router.delete(
  "/bookmarks/:bookmarkId",
  authGuard,
  userOrAdmin,
  validateParams(bookmarkIdParamSchema),
  deleteAudioBookmark,
);

// Admin
router.post(
  "/admin/reciters",
  authGuard,
  adminOnly,
  uploadSingle("avatar"),
  validateRequest(createReciterSchema),
  adminCreateReciter,
);
router.patch(
  "/admin/reciters/:reciterId",
  authGuard,
  adminOnly,
  validateParams(reciterIdParamSchema),
  uploadSingle("avatar"),
  validateRequest(updateReciterSchema),
  adminUpdateReciter,
);
router.post(
  "/admin/tracks",
  authGuard,
  adminOnly,
  uploadAudioSingle("audio"),
  validateRequest(upsertSurahAudioSchema),
  adminUpsertSurahAudio,
);
router.post(
  "/admin/upload-audio",
  authGuard,
  adminOnly,
  uploadAudioSingle("audio"),
  adminUploadAudio,
);
router.post(
  "/admin/upload-avatar",
  authGuard,
  adminOnly,
  uploadSingle("avatar"),
  adminUploadReciterAvatar,
);
router.delete(
  "/admin/reciters/:reciterId",
  authGuard,
  adminOnly,
  validateParams(reciterIdParamSchema),
  adminDeleteReciter,
);
router.delete(
  "/admin/tracks/:trackId",
  authGuard,
  adminOnly,
  validateParams(trackIdParamSchema),
  adminDeleteSurahAudio,
);

export const audioQuranRoute = router;
