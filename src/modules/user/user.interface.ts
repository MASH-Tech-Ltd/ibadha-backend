import { Types } from "mongoose";
import { SupportedLanguage, UserRole } from "../../config/constants";

export type AuthProvider = "local" | "google" | "facebook" | "apple";
export type AccountStatus = "active" | "suspended" | "banned";
export type GenderType = "male" | "female" | "other" | "prefer_not_to_say";
export type OtpPurpose = "email_verify" | "phone_verify" | "password_reset";

export interface IAvatar {
  url: string;
  publicId: string;
}

export interface IUserLocation {
  lat?: number;
  lng?: number;
  city?: string;
  country?: string;
  updatedAt?: Date;
}

export interface IFcmTokenEntry {
  token: string;
  platform: "android" | "ios" | "web";
  deviceId?: string;
  updatedAt: Date;
}

export interface IUserSettingsEmbed {
  language: SupportedLanguage;
  theme: "light" | "dark" | "system";
  madhab: "hanafi" | "shafi" | "maliki" | "hanbali";
  calculationMethod: "karachi" | "mwl" | "isna" | "egypt" | "makkah" | "tehran" | "jafari";
  notifications: {
    prayer: boolean;
    quranReminder: boolean;
    community: boolean;
    voiceRoom: boolean;
  };
  privacy: {
    hideRank: boolean;
    hideLocation: boolean;
    profileVisibility: "public" | "followers" | "private";
  };
  quranPreferences: {
    arabicFontSize: number;
    translationFontSize: number;
    showTranslation: boolean;
    showTransliteration: boolean;
    defaultTranslationId?: string;
    defaultTafsirId?: string;
  };
}

export interface IUser {
  _id: Types.ObjectId;
  fullName: string;
  username?: string;
  email?: string;
  phone?: string;
  passwordHash?: string;
  role: UserRole;
  status: AccountStatus;
  provider: AuthProvider;
  firebaseUid?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  acceptedTermsAt?: Date;
  avatar?: IAvatar;
  bio?: string;
  gender?: GenderType;
  country: string;
  language: SupportedLanguage;
  location?: IUserLocation;
  fcmTokens: IFcmTokenEntry[];
  settings: IUserSettingsEmbed;
  followers: Types.ObjectId[];
  following: Types.ObjectId[];
  followersCount: number;
  followingCount: number;
  refreshToken: string[];
  otpHash?: string;
  otpPurpose?: OtpPurpose;
  otpExpire?: Date;
  otpAttempts: number;
  otpLastSentAt?: Date;
  otpSendCount: number;
  otpWindowStart?: Date;
  failedLoginAttempts: number;
  lockUntil?: Date;
  lastLoginAt?: Date;
  isDeleted: boolean;
  deletedAt?: Date;
  scheduledHardDeleteAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
