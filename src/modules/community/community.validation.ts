import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const postIdParamSchema = z.object({
  postId: z.string().regex(objectIdRegex, "Invalid postId"),
});

export const commentIdParamSchema = z.object({
  commentId: z.string().regex(objectIdRegex, "Invalid commentId"),
});

export const listFeedQuerySchema = z.object({
  tab: z.enum(["for_you", "following", "islamic", "quran", "knowledge"]).default("for_you"),
  hashtag: z.string().trim().max(60).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createPostSchema = z.object({
  type: z.enum(["text", "photo", "poll", "verse_share"]).default("text"),
  category: z.enum(["islamic", "quran", "knowledge", "general"]).default("islamic"),
  content: z.string().trim().min(1).max(2000),
  reference: z.string().trim().max(200).optional(),
  mediaUrls: z.array(z.string().url()).max(4).default([]),
  hashtags: z.array(z.string().trim().max(40)).max(10).default([]),
  visibility: z.enum(["public", "followers"]).default("public"),
  poll: z
    .object({
      question: z.string().trim().min(2).max(240),
      options: z.array(z.string().trim().min(1).max(120)).min(2).max(6),
      expiresAt: z.string().datetime().optional(),
    })
    .optional(),
});

export const votePollSchema = z.object({
  optionIndex: z.coerce.number().int().min(0).max(5),
});

export const createCommentSchema = z.object({
  content: z.string().trim().min(1).max(1000),
  parentCommentId: z.string().regex(objectIdRegex).optional(),
});

export const reportPostSchema = z.object({
  reason: z.string().trim().min(5).max(500),
});
