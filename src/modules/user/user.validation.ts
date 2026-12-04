import { normalizeUsername, USERNAME_REGEX, USERNAME_RULES } from "../../utils/username";
import { z } from "zod";
import { ROLES, SUPPORTED_LANGUAGES } from "../../config/constants";

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    username: z
      .string()
      .transform(normalizeUsername)
      .refine((v) => USERNAME_REGEX.test(v), { message: `Username must be ${USERNAME_RULES}` })
      .optional(),
    bio: z.string().trim().max(300).optional(),
    country: z.string().trim().min(2).max(80).optional(),
    language: z.enum(SUPPORTED_LANGUAGES).optional(),
    gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional(),
    removeAvatar: z.boolean().optional(),
    location: z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        city: z.string().trim().min(1).max(100).optional(),
        country: z.string().trim().min(1).max(80).optional(),
      })
      .strict()
      .optional(),
    fcmToken: z
      .object({
        token: z.string().min(10, "Valid FCM token is required"),
        platform: z.enum(["android", "ios", "web"]).default("android"),
        deviceId: z.string().trim().max(120).optional(),
      })
      .strict()
      .optional(),
    settings: z
      .object({
        language: z.enum(SUPPORTED_LANGUAGES).optional(),
        theme: z.enum(["light", "dark", "system"]).optional(),
        madhab: z.enum(["hanafi", "shafi", "maliki", "hanbali"]).optional(),
        calculationMethod: z
          .enum(["karachi", "mwl", "isna", "egypt", "makkah", "tehran", "jafari"])
          .optional(),
        notifications: z
          .object({
            prayer: z.boolean().optional(),
            quranReminder: z.boolean().optional(),
            community: z.boolean().optional(),
            voiceRoom: z.boolean().optional(),
          })
          .strict()
          .optional(),
        privacy: z
          .object({
            hideRank: z.boolean().optional(),
            hideLocation: z.boolean().optional(),
            profileVisibility: z.enum(["public", "followers", "private"]).optional(),
          })
          .strict()
          .optional(),
        quranPreferences: z
          .object({
            arabicFontSize: z.number().min(14).max(48).optional(),
            translationFontSize: z.number().min(12).max(32).optional(),
            showTranslation: z.boolean().optional(),
            showTransliteration: z.boolean().optional(),
            defaultTranslationId: z.string().trim().optional(),
            defaultTafsirId: z.string().trim().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const usernameCheckQuerySchema = z.object({
  username: z.string().min(1).max(40),
});

export const searchUsersQuerySchema = z.object({
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const adminListUsersQuerySchema = z.object({
  q: z.string().trim().optional(),
  role: z.enum([ROLES.USER, ROLES.ADMIN]).optional(),
  status: z.enum(["active", "suspended", "banned"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const adminUpdateStatusSchema = z
  .object({
    status: z.enum(["active", "suspended", "banned"]),
  })
  .strict();
