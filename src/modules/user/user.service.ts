import {
  assertUsernameAvailable,
  isUsernameDuplicateError,
  isUsernameTaken,
  normalizeUsername,
  usernameFormatProblem,
} from "../../utils/username";
import { Types } from "mongoose";
import { ERROR_CODES, ROLES, UserRole } from "../../config/constants";
import CustomError from "../../helpers/CustomError";
import { deleteCloudinary, uploadAvatarCloudinary } from "../../helpers/cloudinary";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import { IUser } from "./user.interface";
import { userModel } from "./user.models";

// Flatten nested settings keys into MongoDB dot-notation paths for partial updates
const flattenDotPaths = (
  obj: Record<string, unknown>,
  prefix = "",
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === "object" && !Array.isArray(val)) {
      Object.assign(out, flattenDotPaths(val as Record<string, unknown>, path));
    } else {
      out[path] = val;
    }
  }
  return out;
};

// Format public profile while enforcing hideLocation and hideRank privacy settings
const formatPublicUser = (
  user: IUser,
  isFollowing = false,
) => {
  const hideLocation = Boolean(user.settings?.privacy?.hideLocation);
  const hideRank = Boolean(user.settings?.privacy?.hideRank);

  return {
    _id: user._id,
    fullName: user.fullName,
    username: user.username,
    avatar: user.avatar,
    bio: user.bio,
    followersCount: user.followersCount,
    followingCount: user.followingCount,
    isFollowing,
    hideRank,
    ...(hideLocation
      ? {}
      : {
          country: user.country,
          location: user.location
            ? { city: user.location.city, country: user.location.country }
            : undefined,
        }),
  };
};

export const userService = {
  // Get authenticated user's full profile and settings
  async getMyProfile(userId: string) {
    const user = await userModel
      .findOne({ _id: userId, isDeleted: false, status: "active" })
      .select("-fcmTokens")
      .lean();

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    return { user };
  },

  // Update authenticated user's profile fields
  async updateMyProfile(
    userId: string,
    payload: {
      fullName?: string;
      username?: string;
      bio?: string;
      country?: string;
      language?: string;
      gender?: string;
    },
  ) {
    const updateSet: Record<string, unknown> = { ...payload };
    if (payload.language) {
      updateSet["settings.language"] = payload.language;
    }
    if (payload.username !== undefined) {
      await assertUsernameAvailable(payload.username, userId);
    }

    let user;
    try {
      user = await userModel
        .findOneAndUpdate(
          { _id: userId, isDeleted: false, status: "active" },
          { $set: updateSet },
          { new: true, runValidators: true },
        )
        .select("-fcmTokens")
        .lean();
    } catch (error) {
      if (isUsernameDuplicateError(error)) {
        throw new CustomError(409, "This username is already taken", ERROR_CODES.CONFLICT, [
          { field: "username", message: "This username is already taken" },
        ]);
      }
      throw error;
    }

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    return user;
  },

  // Upload avatar to Cloudinary and delete previous asset if present
  async uploadMyAvatar(userId: string, filePath: string) {
    const user = await userModel
      .findOne({ _id: userId, isDeleted: false, status: "active" })
      .select("avatar");

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    const previousPublicId = user.avatar?.publicId;
    const uploaded = await uploadAvatarCloudinary(filePath);

    user.avatar = {
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
    };
    await user.save();

    if (previousPublicId) {
      await deleteCloudinary(previousPublicId);
    }

    return user.avatar;
  },

  // Remove user's avatar and delete Cloudinary asset
  async deleteMyAvatar(userId: string) {
    const user = await userModel
      .findOne({ _id: userId, isDeleted: false, status: "active" })
      .select("avatar");

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    const previousPublicId = user.avatar?.publicId;
    await userModel.updateOne({ _id: userId }, { $unset: { avatar: 1 } });

    if (previousPublicId) {
      await deleteCloudinary(previousPublicId);
    }
  },

  // Get user settings (language, theme, madhab, calculationMethod, privacy, quranPreferences)
  async getMySettings(userId: string) {
    const user = await userModel
      .findOne({ _id: userId, isDeleted: false, status: "active" })
      .select("settings")
      .lean();

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    return user.settings;
  },

  // Partially update user settings and sync top-level language if changed
  async updateMySettings(userId: string, payload: Record<string, unknown>) {
    const updateSet = flattenDotPaths(payload, "settings");
    if (typeof payload.language === "string") {
      updateSet.language = payload.language;
    }

    const user = await userModel
      .findOneAndUpdate(
        { _id: userId, isDeleted: false, status: "active" },
        { $set: updateSet },
        { new: true, runValidators: true },
      )
      .select("settings")
      .lean();

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    return user.settings;
  },

  // Update user's lat/lng/city/country location
  async updateMyLocation(
    userId: string,
    input: { lat: number; lng: number; city?: string; country?: string },
  ) {
    const updateSet: Record<string, unknown> = {
      "location.lat": input.lat,
      "location.lng": input.lng,
      "location.updatedAt": new Date(),
    };
    if (input.city) updateSet["location.city"] = input.city;
    if (input.country) {
      updateSet["location.country"] = input.country;
      updateSet.country = input.country;
    }

    const user = await userModel
      .findOneAndUpdate(
        { _id: userId, isDeleted: false, status: "active" },
        { $set: updateSet },
        { new: true },
      )
      .select("location country")
      .lean();

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }
    return user;
  },

  // Store or refresh FCM device token (capped to latest 10 devices)
  async saveFcmToken(
    userId: string,
    input: { token: string; platform: "android" | "ios" | "web"; deviceId?: string },
  ) {
    await userModel.updateOne(
      { _id: userId },
      { $pull: { fcmTokens: { token: input.token } } },
    );
    await userModel.updateOne(
      { _id: userId },
      {
        $push: {
          fcmTokens: {
            $each: [
              {
                token: input.token,
                platform: input.platform,
                deviceId: input.deviceId,
                updatedAt: new Date(),
              },
            ],
            $slice: -10,
          },
        },
      },
    );
  },

  // Check whether a username is valid and free (for the signed-in user)
  async checkUsername(raw: string, userId: string) {
    const username = normalizeUsername(raw);
    const problem = usernameFormatProblem(username);
    if (problem) return { username, available: false, reason: problem };
    const taken = await isUsernameTaken(username, userId);
    return {
      username,
      available: !taken,
      ...(taken ? { reason: "This username is already taken" } : {}),
    };
  },

  // Get public profile by @username
  async getProfileByUsername(raw: string, viewerId?: string) {
    const user = await userModel
      .findOne({ username: normalizeUsername(raw), isDeleted: false, status: "active" })
      .select("_id")
      .lean();
    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }
    return this.getPublicProfile(user._id.toString(), viewerId);
  },

  // Get public profile respecting profileVisibility, hideLocation, and hideRank
  async getPublicProfile(targetUserId: string, viewerId?: string) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new CustomError(400, "Invalid user ID", ERROR_CODES.VALIDATION_ERROR);
    }

    const user = await userModel
      .findOne({ _id: targetUserId, isDeleted: false, status: "active" })
      .select("_id fullName username avatar bio country location followersCount followingCount settings.privacy +followers")
      .lean();

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    const privacy = user.settings?.privacy;
    const isSelf = viewerId === targetUserId;
    const isFollowing = Boolean(
      viewerId && user.followers?.some((id) => id.toString() === viewerId),
    );

    if (!isSelf && privacy?.profileVisibility === "private") {
      return {
        _id: user._id,
        fullName: user.fullName,
        username: user.username,
        avatar: user.avatar,
        profileVisibility: "private",
        isFollowing,
      };
    }

    if (!isSelf && privacy?.profileVisibility === "followers" && !isFollowing) {
      return {
        _id: user._id,
        fullName: user.fullName,
        username: user.username,
        avatar: user.avatar,
        followersCount: user.followersCount,
        followingCount: user.followingCount,
        profileVisibility: "followers",
        isFollowing: false,
      };
    }

    return formatPublicUser(user, isFollowing);
  },

  // Search active users by name (excludes deleted/banned users and respects privacy)
  async searchUsers(q?: string, page?: number, limit?: number) {
    const { page: p, limit: l, skip } = paginationHelper(page, limit, 20, 50);
    const filter: Record<string, unknown> = { isDeleted: false, status: "active" };

    if (q && q.trim()) {
      const escaped = q.trim().replace(/^@/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { fullName: { $regex: escaped, $options: "i" } },
        { username: { $regex: escaped, $options: "i" } },
      ];
    }

    const [users, total] = await Promise.all([
      userModel
        .find(filter)
        .select("_id fullName username avatar bio country location followersCount followingCount settings.privacy")
        .sort({ followersCount: -1, createdAt: -1 })
        .skip(skip)
        .limit(l)
        .lean(),
      userModel.countDocuments(filter),
    ]);

    return {
      items: users.map((u) => formatPublicUser(u)),
      meta: buildPaginationMeta(p, l, total),
    };
  },

  // Follow a user atomically using $addToSet and $inc
  async followUser(followerId: string, followingId: string) {
    if (!Types.ObjectId.isValid(followingId)) {
      throw new CustomError(400, "Invalid user ID", ERROR_CODES.VALIDATION_ERROR);
    }
    if (followerId === followingId) {
      throw new CustomError(400, "You cannot follow yourself", ERROR_CODES.BAD_REQUEST);
    }

    const target = await userModel
      .findOne({ _id: followingId, isDeleted: false, status: "active" })
      .select("_id")
      .lean();
    if (!target) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    const res = await userModel.updateOne(
      { _id: followerId, following: { $ne: followingId } },
      {
        $addToSet: { following: followingId },
        $inc: { followingCount: 1 },
      },
    );

    if (res.modifiedCount > 0) {
      await userModel.updateOne(
        { _id: followingId, followers: { $ne: followerId } },
        {
          $addToSet: { followers: followerId },
          $inc: { followersCount: 1 },
        },
      );
    }
  },

  // Unfollow a user atomically using $pull and $inc
  async unfollowUser(followerId: string, followingId: string) {
    if (!Types.ObjectId.isValid(followingId)) {
      throw new CustomError(400, "Invalid user ID", ERROR_CODES.VALIDATION_ERROR);
    }

    const res = await userModel.updateOne(
      { _id: followerId, following: followingId },
      {
        $pull: { following: followingId },
        $inc: { followingCount: -1 },
      },
    );

    if (res.modifiedCount > 0) {
      await userModel.updateOne(
        { _id: followingId, followers: followerId, followersCount: { $gt: 0 } },
        {
          $pull: { followers: followerId },
          $inc: { followersCount: -1 },
        },
      );
    }
  },

  // List paginated active followers of a user
  async listFollowers(targetUserId: string, page?: number, limit?: number) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new CustomError(400, "Invalid user ID", ERROR_CODES.VALIDATION_ERROR);
    }

    const { page: p, limit: l, skip } = paginationHelper(page, limit, 20, 50);
    const user = await userModel
      .findOne({ _id: targetUserId, isDeleted: false, status: "active" })
      .select("+followers")
      .lean();

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    const followerIds = user.followers || [];
    const total = followerIds.length;
    const slicedIds = followerIds.slice(skip, skip + l);

    const items = await userModel
      .find({ _id: { $in: slicedIds }, isDeleted: false, status: "active" })
      .select("_id fullName username avatar bio followersCount followingCount")
      .lean();

    return { items, meta: buildPaginationMeta(p, l, total) };
  },

  // List paginated active users followed by target user
  async listFollowing(targetUserId: string, page?: number, limit?: number) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new CustomError(400, "Invalid user ID", ERROR_CODES.VALIDATION_ERROR);
    }

    const { page: p, limit: l, skip } = paginationHelper(page, limit, 20, 50);
    const user = await userModel
      .findOne({ _id: targetUserId, isDeleted: false, status: "active" })
      .select("+following")
      .lean();

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    const followingIds = user.following || [];
    const total = followingIds.length;
    const slicedIds = followingIds.slice(skip, skip + l);

    const items = await userModel
      .find({ _id: { $in: slicedIds }, isDeleted: false, status: "active" })
      .select("_id fullName username avatar bio followersCount followingCount")
      .lean();

    return { items, meta: buildPaginationMeta(p, l, total) };
  },

  // Update a user's profile by :userId (User can update own ID; Admin can update any user)
  async updateUserById(
    targetUserId: string,
    actor: { userId: string; role: string },
    payload: {
      fullName?: string;
      username?: string;
      bio?: string;
      country?: string;
      language?: string;
      gender?: string;
    },
  ) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new CustomError(400, "Invalid user ID", ERROR_CODES.VALIDATION_ERROR);
    }
    if (actor.role !== ROLES.ADMIN && actor.userId !== targetUserId) {
      throw new CustomError(
        403,
        "You are not authorized to update another user's profile",
        ERROR_CODES.FORBIDDEN,
      );
    }

    const updateSet: Record<string, unknown> = { ...payload };
    if (payload.language) {
      updateSet["settings.language"] = payload.language;
    }
    if (payload.username !== undefined) {
      await assertUsernameAvailable(payload.username, targetUserId);
    }

    const user = await userModel
      .findOneAndUpdate(
        { _id: targetUserId, isDeleted: false },
        { $set: updateSet },
        { new: true, runValidators: true },
      )
      .select("-fcmTokens")
      .lean();

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }
    return user;
  },

  // Admin: list all non-deleted users with optional search, role, and status filter
  async adminListUsers(
    q?: string,
    role?: UserRole,
    status?: "active" | "suspended" | "banned",
    page?: number,
    limit?: number,
  ) {
    const { page: p, limit: l, skip } = paginationHelper(page, limit, 20, 100);
    const filter: Record<string, unknown> = { isDeleted: false };
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (q && q.trim()) {
      const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { fullName: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }

    const [items, total] = await Promise.all([
      userModel
        .find(filter)
        .select("-fcmTokens")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(l)
        .lean(),
      userModel.countDocuments(filter),
    ]);

    return { items, meta: buildPaginationMeta(p, l, total) };
  },

  // Admin: update a user's account status (active / suspended / banned)
  async adminUpdateUserStatus(
    targetUserId: string,
    status: "active" | "suspended" | "banned",
  ) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new CustomError(400, "Invalid user ID", ERROR_CODES.VALIDATION_ERROR);
    }

    const update: Record<string, unknown> = { status };
    if (status !== "active") {
      update.refreshToken = [];
    }

    const user = await userModel
      .findOneAndUpdate(
        { _id: targetUserId, isDeleted: false },
        { $set: update },
        { new: true },
      )
      .select("_id fullName email role status")
      .lean();

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }
    return user;
  },

  // Admin: soft-delete a user account and revoke all refresh tokens
  async adminDeleteUser(targetUserId: string) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new CustomError(400, "Invalid user ID", ERROR_CODES.VALIDATION_ERROR);
    }

    const now = new Date();
    const res = await userModel.updateOne(
      { _id: targetUserId, isDeleted: false },
      {
        $set: {
          isDeleted: true,
          deletedAt: now,
          scheduledHardDeleteAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
          refreshToken: [],
        },
      },
    );

    if (res.matchedCount === 0) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }
  },
};
