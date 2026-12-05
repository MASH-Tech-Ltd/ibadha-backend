import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const reciterIdParamSchema = z.object({
  reciterId: z.string().regex(objectIdRegex, "Invalid reciterId"),
});

export const reciterSurahParamSchema = z.object({
  reciterId: z.string().regex(objectIdRegex, "Invalid reciterId"),
  surahNumber: z.coerce.number().int().min(1).max(114),
});

export const bookmarkIdParamSchema = z.object({
  bookmarkId: z.string().regex(objectIdRegex, "Invalid bookmarkId"),
});

export const trackIdParamSchema = z.object({
  trackId: z.string().regex(objectIdRegex, "Invalid trackId"),
});

export const listRecitersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  style: z.enum(["murattal", "mujawwad", "muallim"]).optional(),
  featured: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateAudioProgressSchema = z.object({
  reciterId: z.string().regex(objectIdRegex, "Invalid reciterId"),
  surahNumber: z.coerce.number().int().min(1).max(114),
  positionSeconds: z.coerce.number().min(0),
  durationSeconds: z.coerce.number().min(1),
});

export const createAudioBookmarkSchema = z.object({
  reciterId: z.string().regex(objectIdRegex, "Invalid reciterId"),
  surahNumber: z.coerce.number().int().min(1).max(114),
  positionSeconds: z.coerce.number().min(0).default(0),
  note: z.string().trim().max(300).optional(),
});

export const createReciterSchema = z.object({
  name: z.string().trim().min(2).max(120),
  arabicName: z.string().trim().max(120).optional(),
  // Optional: generated from `name` with slugify when left out.
  slug: z.string().trim().min(2).max(120).optional(),
  avatarUrl: z.string().url().optional(),
  country: z.string().trim().max(80).optional(),
  style: z.enum(["murattal", "mujawwad", "muallim"]).default("murattal"),
  bitrate: z.coerce.number().int().min(32).max(320).default(128),
  audioBaseUrl: z.string().url().optional(),
  isFeatured: z
    .preprocess((v) => v === "true" || v === true, z.boolean())
    .default(false),
  sortOrder: z.coerce.number().int().default(0),
});

export const updateReciterSchema = createReciterSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const upsertSurahAudioSchema = z.object({
  reciterId: z.string().regex(objectIdRegex, "Invalid reciterId"),
  surahNumber: z.coerce.number().int().min(1).max(114),
  surahName: z.string().trim().min(1).max(120),
  arabicName: z.string().trim().max(120).optional(),
  durationSeconds: z.coerce.number().min(1),
  audioUrl: z.string().url().optional(),
  fileSizeBytes: z.coerce.number().min(0).optional(),
  ayahTimings: z
    .array(
      z.object({
        ayahNumber: z.coerce.number().int().min(1),
        startMs: z.coerce.number().min(0),
        endMs: z.coerce.number().min(0),
      }),
    )
    .default([]),
});
