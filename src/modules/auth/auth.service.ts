import { generateUsername } from "../../utils/username";
import bcrypt from "bcrypt";
import { Types } from "mongoose";
import config from "../../config";
import { DEFAULT_BANGLADESH_USER, ERROR_CODES, ROLES } from "../../config/constants";
import CustomError from "../../helpers/CustomError";
import { sendEmail } from "../../helpers/nodeMailer";
import {
  ALLOWED_FIREBASE_PROVIDERS,
  AllowedFirebaseProvider,
  verifyFirebaseIdToken,
} from "../../utils/firebase";
import { generateOtp, hashValue, verifyHashedValue } from "../../utils/otpGenerator";
import { getSmsProvider } from "../../utils/smsProvider";
import {
  signAccessToken,
  signRefreshToken,
  signResetToken,
  verifyRefreshToken,
  verifyResetToken,
} from "../../utils/token";
import { IUser, OtpPurpose } from "../user/user.interface";
import { userModel } from "../user/user.models";

// Strip sensitive auth fields before returning user object
const sanitizeUser = (user: IUser) => ({
  _id: user._id,
  fullName: user.fullName,
  username: user.username,
  email: user.email,
  phone: user.phone,
  role: user.role,
  provider: user.provider,
  isEmailVerified: user.isEmailVerified,
  isPhoneVerified: user.isPhoneVerified,
  avatar: user.avatar,
  country: user.country,
  language: user.language,
  followersCount: user.followersCount,
  followingCount: user.followingCount,
  createdAt: user.createdAt,
});

// Generate, hash, and store a 6-digit OTP on the user document with cooldown & hourly limits
const issueUserOtp = async (user: IUser, purpose: OtpPurpose): Promise<string> => {
  const now = new Date();
  if (user.otpLastSentAt) {
    const secondsSinceLast = (now.getTime() - user.otpLastSentAt.getTime()) / 1000;
    if (secondsSinceLast < config.otp.resendSeconds) {
      const waitSec = Math.ceil(config.otp.resendSeconds - secondsSinceLast);
      throw new CustomError(
        429,
        `Please wait ${waitSec}s before requesting another OTP`,
        ERROR_CODES.OTP_RESEND_COOLDOWN,
      );
    }
  }

  const withinHour =
    user.otpWindowStart && now.getTime() - user.otpWindowStart.getTime() < 60 * 60 * 1000;
  if (withinHour && (user.otpSendCount || 0) >= config.otp.maxSendsPerHour) {
    throw new CustomError(
      429,
      "Maximum OTP requests per hour reached. Please try again later.",
      ERROR_CODES.RATE_LIMIT_EXCEEDED,
    );
  }

  const otp = generateOtp(6);
  await userModel.updateOne(
    { _id: user._id },
    {
      $set: {
        otpHash: hashValue(otp),
        otpPurpose: purpose,
        otpExpire: new Date(now.getTime() + config.otp.expiresMinutes * 60 * 1000),
        otpAttempts: 0,
        otpLastSentAt: now,
        otpSendCount: withinHour ? (user.otpSendCount || 0) + 1 : 1,
        otpWindowStart: withinHour ? user.otpWindowStart : now,
      },
    },
  );

  return otp;
};

// Verify stored OTP hash, expiry, and attempt limit, then clear OTP fields
const verifyUserOtp = async (user: IUser, purpose: OtpPurpose, otp: string): Promise<void> => {
  if (
    !user.otpHash ||
    user.otpPurpose !== purpose ||
    !user.otpExpire ||
    user.otpExpire <= new Date()
  ) {
    throw new CustomError(400, "OTP is invalid or has expired", ERROR_CODES.OTP_EXPIRED);
  }

  if ((user.otpAttempts || 0) >= config.otp.maxAttempts) {
    throw new CustomError(
      429,
      "Maximum OTP verification attempts exceeded. Please request a new OTP.",
      ERROR_CODES.INVALID_OTP,
    );
  }

  if (!verifyHashedValue(otp, user.otpHash)) {
    await userModel.updateOne({ _id: user._id }, { $inc: { otpAttempts: 1 } });
    throw new CustomError(400, "Invalid OTP", ERROR_CODES.INVALID_OTP);
  }

  await userModel.updateOne(
    { _id: user._id },
    {
      $unset: { otpHash: 1, otpPurpose: 1, otpExpire: 1 },
      $set: { otpAttempts: 0 },
    },
  );
};

// Issue JWT access + refresh tokens and store hashed refresh token on user
const issueTokenPair = async (user: IUser, rememberMe: boolean) => {
  const payload = {
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
  };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload, rememberMe);
  const hashedRefresh = hashValue(refreshToken);

  const maxSessions = user.role === ROLES.ADMIN ? -2 : -5;

  await userModel.updateOne(
    { _id: user._id },
    {
      $push: {
        refreshToken: { $each: [hashedRefresh], $slice: maxSessions },
      },
      $set: { lastLoginAt: new Date() },
    },
  );

  return { accessToken, refreshToken };
};

export const authService = {
  // Register a new local user without sending OTP
  async register(input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) {
    const existing = await userModel
      .findOne({ $or: [{ email: input.email }, { phone: input.phone }] })
      .select("_id email phone")
      .lean();

    if (existing) {
      const conflictField = existing.email === input.email ? "email" : "phone";
      throw new CustomError(
        409,
        `An account with this ${conflictField} already exists`,
        ERROR_CODES.CONFLICT,
      );
    }

    const passwordHash = await bcrypt.hash(input.password, config.security.bcryptRounds);
    const user = await userModel.create({
      fullName: input.fullName,
      username: await generateUsername(input.email.split("@")[0] ?? input.fullName),
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: ROLES.USER,
      provider: "local",
      isEmailVerified: true,
      acceptedTermsAt: new Date(),
      country: DEFAULT_BANGLADESH_USER.COUNTRY,
      language: DEFAULT_BANGLADESH_USER.LANGUAGE,
    });

    return sanitizeUser(user);
  },

  // Verify user's email address with 6-digit OTP
  async verifyEmailOtp(email: string, otp: string) {
    const user = await userModel
      .findOne({ email, isDeleted: false })
      .select("+otpHash +otpPurpose +otpExpire +otpAttempts");
    if (!user) {
      throw new CustomError(400, "OTP is invalid or has expired", ERROR_CODES.OTP_EXPIRED);
    }

    await verifyUserOtp(user, "email_verify", otp);
    user.isEmailVerified = true;
    await user.save();

    return sanitizeUser(user);
  },

  // Resend email verification OTP for unverified accounts
  async resendEmailOtp(email: string) {
    const user = await userModel
      .findOne({ email, isDeleted: false })
      .select("+otpLastSentAt +otpSendCount +otpWindowStart")
      .lean();

    if (!user || user.isEmailVerified) return;

    const otp = await issueUserOtp(user, "email_verify");
    await sendEmail({
      to: email,
      subject: "IBADAH Email Verification Code",
      html: `<p>Your IBADAH verification code is <strong>${otp}</strong>. It expires in ${config.otp.expiresMinutes} minutes.</p>`,
      text: `Your IBADAH verification code is ${otp}.`,
    });
  },

  // Send SMS OTP to verify an optional phone number
  async sendPhoneOtp(userId: string, phone: string) {
    const existingPhoneUser = await userModel
      .findOne({ phone, _id: { $ne: userId }, isDeleted: false })
      .select("_id")
      .lean();
    if (existingPhoneUser) {
      throw new CustomError(409, "Phone number is already in use", ERROR_CODES.CONFLICT);
    }

    const user = await userModel
      .findOne({ _id: userId, isDeleted: false })
      .select("+otpLastSentAt +otpSendCount +otpWindowStart")
      .lean();
    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    const otp = await issueUserOtp(user, "phone_verify");
    await getSmsProvider().sendSms(
      phone,
      `Your IBADAH phone verification code is ${otp}. Valid for ${config.otp.expiresMinutes} minutes.`,
    );
  },

  // Verify phone OTP and mark user's phone as verified
  async verifyPhoneOtp(userId: string, phone: string, otp: string) {
    const user = await userModel
      .findOne({ _id: userId, isDeleted: false })
      .select("+otpHash +otpPurpose +otpExpire +otpAttempts");
    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    await verifyUserOtp(user, "phone_verify", otp);
    user.phone = phone;
    user.isPhoneVerified = true;
    await user.save();

    return sanitizeUser(user);
  },

  // Authenticate via email or phone + password with brute-force lockout protection
  async login(input: { identifier: string; password: string; rememberMe: boolean }) {
    const normalized = input.identifier.trim();
    const isEmail = normalized.includes("@");
    const query = isEmail
      ? { email: normalized.toLowerCase(), isDeleted: false }
      : { phone: normalized, isDeleted: false };

    const user = await userModel
      .findOne(query)
      .select("+passwordHash +failedLoginAttempts +lockUntil");

    if (!user || !user.passwordHash) {
      throw new CustomError(401, "Invalid credentials", ERROR_CODES.INVALID_CREDENTIALS);
    }

    if (user.status !== "active") {
      throw new CustomError(
        403,
        `Your account is ${user.status}. Access denied.`,
        ERROR_CODES.ACCOUNT_DISABLED,
      );
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      throw new CustomError(
        423,
        "Account temporarily locked due to multiple failed login attempts. Try again later.",
        ERROR_CODES.ACCOUNT_LOCKED,
      );
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      const nextAttempts = (user.failedLoginAttempts || 0) + 1;
      const updateData: Record<string, unknown> = { failedLoginAttempts: nextAttempts };
      if (nextAttempts >= config.loginProtection.maxAttempts) {
        updateData.lockUntil = new Date(
          Date.now() + config.loginProtection.lockMinutes * 60 * 1000,
        );
      }
      await userModel.updateOne({ _id: user._id }, { $set: updateData });
      throw new CustomError(401, "Invalid credentials", ERROR_CODES.INVALID_CREDENTIALS);
    }

    if (!user.isEmailVerified) {
      throw new CustomError(
        403,
        "Please verify your email address before logging in",
        ERROR_CODES.FORBIDDEN,
      );
    }

    await userModel.updateOne(
      { _id: user._id },
      { $set: { failedLoginAttempts: 0 }, $unset: { lockUntil: 1 } },
    );

    const tokens = await issueTokenPair(user, input.rememberMe);
    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  },

  // Verify Firebase social idToken (Google/Facebook/Apple) and issue own JWT tokens
  async socialLogin(input: { idToken: string; fullName?: string | undefined }) {
    const decoded = await verifyFirebaseIdToken(input.idToken);
    const providerId = decoded.firebase?.sign_in_provider;

    if (
      !providerId ||
      !ALLOWED_FIREBASE_PROVIDERS.includes(providerId as AllowedFirebaseProvider)
    ) {
      throw new CustomError(
        400,
        "Unsupported social login provider",
        ERROR_CODES.BAD_REQUEST,
      );
    }

    const providerMap: Record<AllowedFirebaseProvider, "google" | "facebook" | "apple"> = {
      "google.com": "google",
      "facebook.com": "facebook",
      "apple.com": "apple",
    };
    const mappedProvider = providerMap[providerId as AllowedFirebaseProvider];

    let user = await userModel.findOne({ firebaseUid: decoded.uid, isDeleted: false });

    if (!user && decoded.email && decoded.email_verified) {
      const existingByEmail = await userModel.findOne({
        email: decoded.email.toLowerCase(),
        isDeleted: false,
      });

      if (existingByEmail) {
        existingByEmail.firebaseUid = decoded.uid;
        existingByEmail.isEmailVerified = true;
        if (!existingByEmail.avatar?.url && decoded.picture) {
          existingByEmail.avatar = { url: decoded.picture, publicId: "" };
        }
        await existingByEmail.save();
        user = existingByEmail;
      }
    }

    if (!user) {
      const resolvedName =
        (typeof decoded.name === "string" && decoded.name.trim()) ||
        (mappedProvider === "apple" ? input.fullName?.trim() : undefined) ||
        "IBADAH User";

      user = await userModel.create({
        fullName: resolvedName,
        username: await generateUsername(decoded.email?.split("@")[0] ?? resolvedName),
        ...(decoded.email ? { email: decoded.email.toLowerCase() } : {}),
        firebaseUid: decoded.uid,
        provider: mappedProvider,
        role: ROLES.USER,
        isEmailVerified: Boolean(decoded.email_verified),
        acceptedTermsAt: new Date(),
        ...(decoded.picture ? { avatar: { url: decoded.picture, publicId: "" } } : {}),
        country: DEFAULT_BANGLADESH_USER.COUNTRY,
        language: DEFAULT_BANGLADESH_USER.LANGUAGE,
      });
    } else if (user.status !== "active") {
      throw new CustomError(
        403,
        `Your account is ${user.status}. Access denied.`,
        ERROR_CODES.ACCOUNT_DISABLED,
      );
    }

    const tokens = await issueTokenPair(user, true);
    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  },

  // Rotate refresh token with reuse detection (revokes all tokens on replay)
  async refreshToken(token: string) {
    const decoded = verifyRefreshToken(token);
    const incomingHash = hashValue(token);

    const user = await userModel
      .findById(decoded.userId)
      .select("_id email role status isDeleted +refreshToken");

    if (!user || user.isDeleted || user.status !== "active") {
      throw new CustomError(401, "Account unavailable", ERROR_CODES.UNAUTHORIZED);
    }

    if (!user.refreshToken.includes(incomingHash)) {
      // Token reuse or revoked: clear all refresh tokens for this user
      await userModel.updateOne({ _id: user._id }, { $set: { refreshToken: [] } });
      throw new CustomError(
        401,
        "Refresh token is invalid or reused. Please log in again.",
        ERROR_CODES.TOKEN_REUSE_DETECTED,
      );
    }

    const newAccessToken = signAccessToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    });
    const newRefreshToken = signRefreshToken(
      { userId: user._id.toString(), email: user.email, role: user.role },
      true,
    );

    const maxSessions = user.role === ROLES.ADMIN ? -2 : -5;
    const updatedTokens = user.refreshToken
      .filter((t) => t !== incomingHash)
      .concat(hashValue(newRefreshToken))
      .slice(maxSessions);

    await userModel.updateOne(
      { _id: user._id },
      { $set: { refreshToken: updatedTokens } },
    );

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  },

  // Revoke current device refresh token (or all if token not provided)
  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await userModel.updateOne(
        { _id: userId },
        { $pull: { refreshToken: hashValue(refreshToken) } },
      );
      return;
    }
    await userModel.updateOne({ _id: userId }, { $set: { refreshToken: [] } });
  },

  // Revoke all active refresh tokens across all devices
  async logoutAll(userId: string) {
    await userModel.updateOne({ _id: userId }, { $set: { refreshToken: [] } });
  },

  // Send password reset OTP to user email (generic response prevents enumeration)
  async forgotPassword(email: string) {
    const user = await userModel
      .findOne({ email, isDeleted: false })
      .select("+otpLastSentAt +otpSendCount +otpWindowStart")
      .lean();

    if (!user) return;

    const otp = await issueUserOtp(user, "password_reset");
    await sendEmail({
      to: email,
      subject: "IBADAH Password Reset Code",
      html: `<p>Your password reset code is <strong>${otp}</strong>. It expires in ${config.otp.expiresMinutes} minutes.</p>`,
      text: `Your IBADAH password reset code is ${otp}.`,
    });
  },

  // Verify password reset OTP and return short-lived reset token
  async verifyResetOtp(email: string, otp: string) {
    const user = await userModel
      .findOne({ email, isDeleted: false })
      .select("+otpHash +otpPurpose +otpExpire +otpAttempts")
      .lean();
    if (!user) {
      throw new CustomError(400, "OTP is invalid or has expired", ERROR_CODES.OTP_EXPIRED);
    }

    await verifyUserOtp(user, "password_reset", otp);
    return { resetToken: signResetToken(user._id.toString()) };
  },

  // Reset password using verified reset token and revoke all sessions
  async resetPassword(resetToken: string, newPassword: string) {
    const decoded = verifyResetToken(resetToken);
    if (decoded.purpose !== "password_reset" || !decoded.userId) {
      throw new CustomError(401, "Invalid reset token", ERROR_CODES.TOKEN_INVALID);
    }

    const passwordHash = await bcrypt.hash(newPassword, config.security.bcryptRounds);
    const user = await userModel.findOneAndUpdate(
      { _id: decoded.userId, isDeleted: false },
      {
        $set: { passwordHash, failedLoginAttempts: 0, refreshToken: [] },
        $unset: { lockUntil: 1 },
      },
      { new: true },
    );
    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }
  },

  // Change password for authenticated local user and revoke existing refresh tokens
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await userModel
      .findOne({ _id: userId, isDeleted: false })
      .select("+passwordHash");

    if (!user || !user.passwordHash) {
      throw new CustomError(
        400,
        "Password change is not available for social-only accounts",
        ERROR_CODES.BAD_REQUEST,
      );
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new CustomError(401, "Current password is incorrect", ERROR_CODES.INVALID_CREDENTIALS);
    }

    user.passwordHash = await bcrypt.hash(newPassword, config.security.bcryptRounds);
    user.refreshToken = [];
    await user.save();
  },

  // Soft-delete account by :id (User: own ID with password/idToken; Admin: any ID without password)
  async deleteAccount(
    targetUserId: string,
    actor: { userId: string; role: string },
    input: { password?: string | undefined; idToken?: string | undefined } = {},
  ) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new CustomError(400, "Invalid user ID", ERROR_CODES.VALIDATION_ERROR);
    }

    if (actor.role !== ROLES.ADMIN && actor.userId !== targetUserId) {
      throw new CustomError(
        403,
        "You are not authorized to delete another user's account",
        ERROR_CODES.FORBIDDEN,
      );
    }

    const user = await userModel
      .findOne({ _id: targetUserId, isDeleted: false })
      .select("+passwordHash");

    if (!user) {
      throw new CustomError(404, "User not found", ERROR_CODES.NOT_FOUND);
    }

    if (actor.role !== ROLES.ADMIN) {
      if (user.provider === "local") {
        if (!input.password || !user.passwordHash) {
          throw new CustomError(
            400,
            "Password confirmation is required to delete your account",
            ERROR_CODES.BAD_REQUEST,
          );
        }
        const match = await bcrypt.compare(input.password, user.passwordHash);
        if (!match) {
          throw new CustomError(401, "Incorrect password", ERROR_CODES.INVALID_CREDENTIALS);
        }
      } else {
        if (!input.idToken) {
          throw new CustomError(
            400,
            "Fresh social re-authentication (idToken) is required",
            ERROR_CODES.BAD_REQUEST,
          );
        }
        const decoded = await verifyFirebaseIdToken(input.idToken);
        if (decoded.uid !== user.firebaseUid) {
          throw new CustomError(401, "Social token does not match account", ERROR_CODES.UNAUTHORIZED);
        }
      }
    }

    const now = new Date();
    user.isDeleted = true;
    user.deletedAt = now;
    user.scheduledHardDeleteAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    user.refreshToken = [];
    await user.save();
  },
};
