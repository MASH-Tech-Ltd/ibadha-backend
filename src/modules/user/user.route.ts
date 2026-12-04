import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { uploadSingle } from "../../middleware/multer.middleware";
import { permission } from "../../middleware/permission.middleware";
import { validateQuery, validateRequest } from "../../middleware/validateRequest.middleware";
import {
  adminDeleteUser,
  adminListUsers,
  adminUpdateUserStatus,
  checkUsername,
  followUser,
  getMyProfile,
  getProfileByUsername,
  getPublicProfile,
  listFollowers,
  listFollowing,
  searchUsers,
  unfollowUser,
  updateMyProfile,
  updateUserById,
} from "./user.controller";
import {
  adminListUsersQuerySchema,
  adminUpdateStatusSchema,
  paginationQuerySchema,
  searchUsersQuerySchema,
  updateProfileSchema,
  usernameCheckQuerySchema,
} from "./user.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const adminOnly = permission([ROLES.ADMIN]);

// Admin Only: List all users (filterable by q, role, status)
router.get("/admin/all", authGuard, adminOnly, validateQuery(adminListUsersQuerySchema), adminListUsers);

// Authenticated (User + Admin): Get & update own profile (includes avatar, location, fcmToken, settings)
router.get("/me", authGuard, userOrAdmin, getMyProfile);
router.patch(
  "/me",
  authGuard,
  userOrAdmin,
  uploadSingle("avatar"),
  validateRequest(updateProfileSchema),
  updateMyProfile,
);

// Authenticated (User + Admin): Search users & view/update profile by :userId
router.get("/search", authGuard, userOrAdmin, validateQuery(searchUsersQuerySchema), searchUsers);
router.get(
  "/username/check",
  authGuard,
  userOrAdmin,
  validateQuery(usernameCheckQuerySchema),
  checkUsername,
);
router.get("/u/:username", authGuard, userOrAdmin, getProfileByUsername);
router.get("/:userId", authGuard, userOrAdmin, getPublicProfile);
router.patch("/:userId", authGuard, userOrAdmin, validateRequest(updateProfileSchema), updateUserById);

// Admin Only: Update user status & soft-delete user by :userId (7-day TTL)
router.patch(
  "/:userId/status",
  authGuard,
  adminOnly,
  validateRequest(adminUpdateStatusSchema),
  adminUpdateUserStatus,
);
router.delete("/:userId", authGuard, adminOnly, adminDeleteUser);

// Authenticated (User + Admin): Follow, unfollow & list social graph
router.post("/:userId/follow", authGuard, userOrAdmin, followUser);
router.delete("/:userId/follow", authGuard, userOrAdmin, unfollowUser);
router.get("/:userId/followers", authGuard, userOrAdmin, validateQuery(paginationQuerySchema), listFollowers);
router.get("/:userId/following", authGuard, userOrAdmin, validateQuery(paginationQuerySchema), listFollowing);

export const userRoute = router;
