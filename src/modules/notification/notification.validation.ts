import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const notificationIdParamSchema = z.object({
  notificationId: z.string().regex(objectIdRegex, "Invalid notificationId"),
});

export const listNotificationsQuerySchema = z.object({
  type: z
    .enum(["prayer", "quran", "hadith", "community", "voice_room", "ranking", "system"])
    .optional(),
  unreadOnly: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const broadcastNotificationSchema = z.object({
  userId: z.string().regex(objectIdRegex).optional(),
  type: z
    .enum(["prayer", "quran", "hadith", "community", "voice_room", "ranking", "system"])
    .default("system"),
  title: z.string().trim().min(2).max(140),
  body: z.string().trim().min(2).max(500),
  data: z.record(z.string(), z.unknown()).optional(),
});
