import mongoose, { Schema } from "mongoose";
import { DEFAULT_BANGLADESH_USER, ROLES, SUPPORTED_LANGUAGES } from "../../config/constants";
import { IUser } from "./user.interface";

const userSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    // Public handle (@username): lowercase, unique when set
    username: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
      maxlength: 30,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    phone: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    passwordHash: { type: String, select: false },
    role: {
      type: String,
      enum: [ROLES.USER, ROLES.ADMIN],
      default: ROLES.USER,
    },
    status: {
      type: String,
      enum: ["active", "suspended", "banned"],
      default: "active",
    },
    provider: {
      type: String,
      enum: ["local", "google", "facebook", "apple"],
      default: "local",
    },
    firebaseUid: {
      type: String,
      unique: true,
      sparse: true,
    },
    isEmailVerified: { type: Boolean, default: false },
    isPhoneVerified: { type: Boolean, default: false },
    acceptedTermsAt: { type: Date },
    avatar: {
      url: { type: String },
      publicId: { type: String },
    },
    bio: { type: String, trim: true, maxlength: 300 },
    gender: {
      type: String,
      enum: ["male", "female", "other", "prefer_not_to_say"],
    },
    country: { type: String, default: DEFAULT_BANGLADESH_USER.COUNTRY, trim: true },
    language: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: DEFAULT_BANGLADESH_USER.LANGUAGE,
    },
    location: {
      lat: { type: Number },
      lng: { type: Number },
      city: { type: String, trim: true },
      country: { type: String, trim: true },
      updatedAt: { type: Date },
    },
    fcmTokens: [
      {
        token: { type: String, required: true },
        platform: { type: String, enum: ["android", "ios", "web"], default: "android" },
        deviceId: { type: String },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
    settings: {
      language: {
        type: String,
        enum: SUPPORTED_LANGUAGES,
        default: DEFAULT_BANGLADESH_USER.LANGUAGE,
      },
      theme: { type: String, enum: ["light", "dark", "system"], default: "light" },
      madhab: {
        type: String,
        enum: ["hanafi", "shafi", "maliki", "hanbali"],
        default: DEFAULT_BANGLADESH_USER.MADHAB,
      },
      calculationMethod: {
        type: String,
        enum: ["karachi", "mwl", "isna", "egypt", "makkah", "tehran", "jafari"],
        default: DEFAULT_BANGLADESH_USER.CALCULATION_METHOD,
      },
      notifications: {
        prayer: { type: Boolean, default: true },
        quranReminder: { type: Boolean, default: true },
        community: { type: Boolean, default: true },
        voiceRoom: { type: Boolean, default: true },
      },
      privacy: {
        hideRank: { type: Boolean, default: false },
        hideLocation: { type: Boolean, default: false },
        profileVisibility: {
          type: String,
          enum: ["public", "followers", "private"],
          default: "public",
        },
      },
      quranPreferences: {
        arabicFontSize: { type: Number, default: 26, min: 14, max: 48 },
        translationFontSize: { type: Number, default: 16, min: 12, max: 32 },
        showTranslation: { type: Boolean, default: true },
        showTransliteration: { type: Boolean, default: false },
        defaultTranslationId: { type: String },
        defaultTafsirId: { type: String },
      },
    },
    followers: [{ type: Schema.Types.ObjectId, ref: "User", select: false }],
    following: [{ type: Schema.Types.ObjectId, ref: "User", select: false }],
    followersCount: { type: Number, default: 0, min: 0 },
    followingCount: { type: Number, default: 0, min: 0 },
    refreshToken: { type: [String], default: [], select: false },
    otpHash: { type: String, select: false },
    otpPurpose: {
      type: String,
      enum: ["email_verify", "phone_verify", "password_reset"],
      select: false,
    },
    otpExpire: { type: Date, select: false },
    otpAttempts: { type: Number, default: 0, select: false },
    otpLastSentAt: { type: Date, select: false },
    otpSendCount: { type: Number, default: 0, select: false },
    otpWindowStart: { type: Date, select: false },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    lastLoginAt: { type: Date },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
    scheduledHardDeleteAt: { type: Date },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

userSchema.index({ fullName: "text" }, { language_override: "textSearchLanguage" });
userSchema.index({ country: 1, isDeleted: 1, status: 1 });
userSchema.index({ scheduledHardDeleteAt: 1 }, { expireAfterSeconds: 0 });

export const userModel =
  (mongoose.models.User as mongoose.Model<IUser>) ||
  mongoose.model<IUser>("User", userSchema);
