import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const roomIdParamSchema = z.object({
  roomId: z.string().regex(objectIdRegex, "Invalid roomId"),
});

export const roomUserParamSchema = z.object({
  roomId: z.string().regex(objectIdRegex, "Invalid roomId"),
  userId: z.string().regex(objectIdRegex, "Invalid userId"),
});

export const listRoomsQuerySchema = z.object({
  status: z.enum(["live", "scheduled", "ended"]).optional(),
  category: z
    .enum([
      "quran_tafsir",
      "hifz_revision",
      "islamic_discussion",
      "youth_talk",
      "seerah",
      "general",
    ])
    .optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createRoomSchema = z.object({
  title: z.string().trim().min(3).max(140),
  subtitle: z.string().trim().max(240).optional(),
  category: z
    .enum([
      "quran_tafsir",
      "hifz_revision",
      "islamic_discussion",
      "youth_talk",
      "seerah",
      "general",
    ])
    .default("general"),
  scheduledAt: z.string().datetime().optional(),
  maxParticipants: z.coerce.number().int().min(2).max(1000).default(200),
  isAudioQualityHd: z.boolean().default(true),
  coverIcon: z.string().trim().max(300).optional(),
});

export const toggleMuteSchema = z.object({
  targetUserId: z.string().regex(objectIdRegex).optional(),
  isMuted: z.boolean(),
});

export const updateParticipantRoleSchema = z.object({
  role: z.enum(["co_host", "speaker", "listener"]),
});

export const moderateRoomSchema = z.object({
  action: z.enum(["kick", "ban", "unban", "end_room", "start_room"]),
  targetUserId: z.string().regex(objectIdRegex).optional(),
});

export const reportRoomSchema = z.object({
  reportedUserId: z.string().regex(objectIdRegex).optional(),
  reason: z.string().trim().min(5).max(500),
});
