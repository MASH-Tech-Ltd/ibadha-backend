import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const slugParamSchema = z.object({
  slug: z.string().trim().min(1).max(100),
});

export const hadithIdParamSchema = z.object({
  hadithId: z.string().regex(objectIdRegex, "Invalid hadithId"),
});

export const noteIdParamSchema = z.object({
  noteId: z.string().regex(objectIdRegex, "Invalid noteId"),
});

export const listHadithsQuerySchema = z.object({
  bookNumber: z.coerce.number().int().min(1).optional(),
  grade: z.enum(["sahih", "hasan", "daif", "mawdu", "unknown"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const searchHadithQuerySchema = z.object({
  q: z.string().trim().min(1).max(150),
  collectionSlug: z.string().trim().optional(),
  grade: z.enum(["sahih", "hasan", "daif", "mawdu", "unknown"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const markHadithReadSchema = z.object({
  hadithId: z.string().regex(objectIdRegex, "Invalid hadithId"),
});

export const createHadithBookmarkSchema = z.object({
  hadithId: z.string().regex(objectIdRegex, "Invalid hadithId"),
  note: z.string().trim().max(300).optional(),
  tags: z.array(z.string().trim().max(40)).max(10).default([]),
});

export const createHadithNoteSchema = z.object({
  hadithId: z.string().regex(objectIdRegex, "Invalid hadithId"),
  content: z.string().trim().min(1).max(2000),
  tags: z.array(z.string().trim().max(40)).max(10).default([]),
});

export const updateHadithNoteSchema = z.object({
  content: z.string().trim().min(1).max(2000).optional(),
  tags: z.array(z.string().trim().max(40)).max(10).optional(),
});

export const createCollectionSchema = z.object({
  name: z.string().trim().min(2).max(140),
  arabicName: z.string().trim().max(140).optional(),
  // Optional: generated from `name` with slugify when left out.
  slug: z.string().trim().min(2).max(100).optional(),
  author: z.string().trim().max(140).optional(),
  totalHadiths: z.coerce.number().int().min(0).default(0),
  description: z.string().trim().max(500).optional(),
  iconUrl: z.string().url().optional(),
  sortOrder: z.coerce.number().int().default(0),
});

export const createHadithSchema = z.object({
  collectionSlug: z.string().trim().min(2).max(100),
  hadithNumber: z.coerce.number().int().min(1),
  bookNumber: z.coerce.number().int().min(1).optional(),
  bookName: z.string().trim().max(200).optional(),
  chapterName: z.string().trim().max(200).optional(),
  arabicText: z.string().trim().min(1),
  translations: z.object({
    en: z.string().optional(),
    bn: z.string().optional(),
    ur: z.string().optional(),
  }),
  narrator: z.string().trim().max(200).optional(),
  grade: z.enum(["sahih", "hasan", "daif", "mawdu", "unknown"]).default("sahih"),
  reference: z.string().trim().min(1).max(200),
  audioUrl: z.string().url().optional(),
  tags: z.array(z.string().trim().max(40)).max(15).default([]),
});
