import { Request, Response } from "express";
import { UserRole } from "../../config/constants";
import ApiResponse from "../../utils/apiResponse";
import { asyncHandler } from "../../utils/asyncHandler";
import { userService } from "./user.service";

// Get authenticated user's profile and settings
export const getMyProfile = asyncHandler(async (req: Request, res: Response) => {
  const data = await userService.getMyProfile(req.user!._id.toString());
  ApiResponse.sendSuccess(res, 200, "Profile retrieved successfully", data);
});

// Update authenticated user's profile, avatar, location, fcmToken, or settings
export const updateMyProfile = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id.toString();
  const { location, fcmToken, settings, removeAvatar, ...profileFields } = req.body;

  if (Object.keys(profileFields).length > 0) {
    await userService.updateMyProfile(userId, profileFields);
  }
  if (req.file?.path) {
    await userService.uploadMyAvatar(userId, req.file.path);
  } else if (removeAvatar) {
    await userService.deleteMyAvatar(userId);
  }
  if (location) {
    await userService.updateMyLocation(userId, location);
  }
  if (fcmToken) {
    await userService.saveFcmToken(userId, fcmToken);
  }
  if (settings && Object.keys(settings).length > 0) {
    await userService.updateMySettings(userId, settings);
  }

  const data = await userService.getMyProfile(userId);
  ApiResponse.sendSuccess(res, 200, "Profile updated successfully", data);
});

// Search active users by name
export const searchUsers = asyncHandler(async (req: Request, res: Response) => {
  const result = await userService.searchUsers(
    req.query.q as string | undefined,
    req.query.page as number | undefined,
    req.query.limit as number | undefined,
  );
  ApiResponse.sendSuccess(res, 200, "Users retrieved successfully", result.items, result.meta);
});

// Get another user's public profile
export const getPublicProfile = asyncHandler(async (req: Request, res: Response) => {
  const profile = await userService.getPublicProfile(
    String(req.params.userId),
    req.user?._id.toString(),
  );
  ApiResponse.sendSuccess(res, 200, "Public profile retrieved", { user: profile });
});

// Check whether a username is valid and free: GET /user/username/check?username=
export const checkUsername = asyncHandler(async (req: Request, res: Response) => {
  const result = await userService.checkUsername(
    String(req.query.username ?? ""),
    req.user!._id.toString(),
  );
  ApiResponse.sendSuccess(res, 200, "Username checked", result);
});

// Public profile by @username: GET /user/u/:username
export const getProfileByUsername = asyncHandler(async (req: Request, res: Response) => {
  const profile = await userService.getProfileByUsername(
    String(req.params.username),
    req.user?._id.toString(),
  );
  ApiResponse.sendSuccess(res, 200, "Public profile retrieved", { user: profile });
});

// Update user profile by :userId (own ID for User; any ID for Admin)
export const updateUserById = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.updateUserById(
    String(req.params.userId),
    { userId: req.user!._id.toString(), role: req.user!.role },
    req.body,
  );
  ApiResponse.sendSuccess(res, 200, "User updated successfully", { user });
});

// Admin: list all users with optional role and status filters
export const adminListUsers = asyncHandler(async (req: Request, res: Response) => {
  const result = await userService.adminListUsers(
    req.query.q as string | undefined,
    req.query.role as UserRole | undefined,
    req.query.status as "active" | "suspended" | "banned" | undefined,
    req.query.page as number | undefined,
    req.query.limit as number | undefined,
  );
  ApiResponse.sendSuccess(res, 200, "Users retrieved successfully", result.items, result.meta);
});

// Admin: update user status (active / suspended / banned)
export const adminUpdateUserStatus = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.adminUpdateUserStatus(
    String(req.params.userId),
    req.body.status,
  );
  ApiResponse.sendSuccess(res, 200, "User status updated successfully", { user });
});

// Admin: soft-delete user account (7-day TTL)
export const adminDeleteUser = asyncHandler(async (req: Request, res: Response) => {
  await userService.adminDeleteUser(String(req.params.userId));
  ApiResponse.sendSuccess(res, 200, "User scheduled for deletion in 7 days");
});

// Follow target user
export const followUser = asyncHandler(async (req: Request, res: Response) => {
  await userService.followUser(req.user!._id.toString(), String(req.params.userId));
  ApiResponse.sendSuccess(res, 200, "Followed user successfully");
});

// Unfollow target user
export const unfollowUser = asyncHandler(async (req: Request, res: Response) => {
  await userService.unfollowUser(req.user!._id.toString(), String(req.params.userId));
  ApiResponse.sendSuccess(res, 200, "Unfollowed user successfully");
});

// List followers of target user
export const listFollowers = asyncHandler(async (req: Request, res: Response) => {
  const result = await userService.listFollowers(
    String(req.params.userId),
    req.query.page as number | undefined,
    req.query.limit as number | undefined,
  );
  ApiResponse.sendSuccess(res, 200, "Followers retrieved", result.items, result.meta);
});

// List users followed by target user
export const listFollowing = asyncHandler(async (req: Request, res: Response) => {
  const result = await userService.listFollowing(
    String(req.params.userId),
    req.query.page as number | undefined,
    req.query.limit as number | undefined,
  );
  ApiResponse.sendSuccess(res, 200, "Following retrieved", result.items, result.meta);
});
