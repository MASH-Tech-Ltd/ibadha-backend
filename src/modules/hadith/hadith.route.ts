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
  adminCreateCollection,
  adminCreateHadith,
  createHadithBookmark,
  createHadithNote,
  deleteHadithBookmark,
  deleteHadithNote,
  getHadithById,
  getHadithOverview,
  listCollectionHadiths,
  listCollections,
  listHadithBookmarks,
  listHadithNotes,
  markHadithRead,
  searchHadiths,
  updateHadithNote,
} from "./hadith.controller";
import {
  createCollectionSchema,
  createHadithBookmarkSchema,
  createHadithNoteSchema,
  createHadithSchema,
  hadithIdParamSchema,
  listHadithsQuerySchema,
  markHadithReadSchema,
  noteIdParamSchema,
  searchHadithQuerySchema,
  slugParamSchema,
  updateHadithNoteSchema,
} from "./hadith.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const adminOnly = permission([ROLES.ADMIN]);
const writeLimiter = rateLimiter(15, 120, "Too many hadith write requests", "hadith-write:");

// Public
router.get("/collections", listCollections);
router.get(
  "/collections/:slug/hadiths",
  validateParams(slugParamSchema),
  validateQuery(listHadithsQuerySchema),
  listCollectionHadiths,
);
router.get("/search", validateQuery(searchHadithQuerySchema), searchHadiths);

// Authenticated
router.get("/overview", authGuard, userOrAdmin, getHadithOverview);
router.post(
  "/read",
  authGuard,
  userOrAdmin,
  writeLimiter,
  validateRequest(markHadithReadSchema),
  markHadithRead,
);
router.post(
  "/bookmarks",
  authGuard,
  userOrAdmin,
  writeLimiter,
  validateRequest(createHadithBookmarkSchema),
  createHadithBookmark,
);
router.get("/bookmarks", authGuard, userOrAdmin, listHadithBookmarks);
router.delete(
  "/bookmarks/:hadithId",
  authGuard,
  userOrAdmin,
  validateParams(hadithIdParamSchema),
  deleteHadithBookmark,
);
router.post(
  "/notes",
  authGuard,
  userOrAdmin,
  writeLimiter,
  validateRequest(createHadithNoteSchema),
  createHadithNote,
);
router.get("/notes", authGuard, userOrAdmin, listHadithNotes);
router.patch(
  "/notes/:noteId",
  authGuard,
  userOrAdmin,
  validateParams(noteIdParamSchema),
  validateRequest(updateHadithNoteSchema),
  updateHadithNote,
);
router.delete(
  "/notes/:noteId",
  authGuard,
  userOrAdmin,
  validateParams(noteIdParamSchema),
  deleteHadithNote,
);

// Public single hadith (kept after /overview, /bookmarks, /notes, /search)
router.get("/:hadithId", validateParams(hadithIdParamSchema), getHadithById);

// Admin
router.post(
  "/admin/collections",
  authGuard,
  adminOnly,
  validateRequest(createCollectionSchema),
  adminCreateCollection,
);
router.post(
  "/admin/hadiths",
  authGuard,
  adminOnly,
  validateRequest(createHadithSchema),
  adminCreateHadith,
);

export const hadithRoute = router;
