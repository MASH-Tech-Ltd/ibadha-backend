import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import { uploadSingle } from "../../middleware/multer.middleware";
import { rateLimiter } from "../../middleware/rateLimiter.middleware";
import {
  validateParams,
  validateQuery,
  validateRequest,
} from "../../middleware/validateRequest.middleware";
import {
  createComment,
  createPost,
  deleteComment,
  deletePost,
  getPostById,
  listComments,
  listFeed,
  reportPost,
  sharePost,
  toggleLikePost,
  uploadPostMedia,
  votePoll,
} from "./community.controller";
import {
  commentIdParamSchema,
  createCommentSchema,
  createPostSchema,
  listFeedQuerySchema,
  postIdParamSchema,
  reportPostSchema,
  votePollSchema,
} from "./community.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const postLimiter = rateLimiter(15, 30, "Too many posts created", "community-post:");
const mediaLimiter = rateLimiter(20, 30, "Too many image uploads", "community-media:");
const interactLimiter = rateLimiter(15, 180, "Too many community interactions", "community-act:");

// Feed & Post Read
router.get("/posts", authGuard, userOrAdmin, validateQuery(listFeedQuerySchema), listFeed);
router.get("/posts/:postId", authGuard, userOrAdmin, validateParams(postIdParamSchema), getPostById);

// Post Write & Interactions
router.post(
  "/media",
  authGuard,
  userOrAdmin,
  mediaLimiter,
  uploadSingle("image"),
  uploadPostMedia,
);
router.post(
  "/posts",
  authGuard,
  userOrAdmin,
  postLimiter,
  validateRequest(createPostSchema),
  createPost,
);
router.delete(
  "/posts/:postId",
  authGuard,
  userOrAdmin,
  validateParams(postIdParamSchema),
  deletePost,
);
router.post(
  "/posts/:postId/like",
  authGuard,
  userOrAdmin,
  interactLimiter,
  validateParams(postIdParamSchema),
  toggleLikePost,
);
router.post(
  "/posts/:postId/share",
  authGuard,
  userOrAdmin,
  interactLimiter,
  validateParams(postIdParamSchema),
  sharePost,
);
router.post(
  "/posts/:postId/poll/vote",
  authGuard,
  userOrAdmin,
  interactLimiter,
  validateParams(postIdParamSchema),
  validateRequest(votePollSchema),
  votePoll,
);
router.get(
  "/posts/:postId/comments",
  authGuard,
  userOrAdmin,
  validateParams(postIdParamSchema),
  listComments,
);
router.post(
  "/posts/:postId/comments",
  authGuard,
  userOrAdmin,
  interactLimiter,
  validateParams(postIdParamSchema),
  validateRequest(createCommentSchema),
  createComment,
);
router.delete(
  "/comments/:commentId",
  authGuard,
  userOrAdmin,
  validateParams(commentIdParamSchema),
  deleteComment,
);
router.post(
  "/posts/:postId/report",
  authGuard,
  userOrAdmin,
  validateParams(postIdParamSchema),
  validateRequest(reportPostSchema),
  reportPost,
);

export const communityRoute = router;
