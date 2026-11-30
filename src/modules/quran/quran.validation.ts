import { z } from "zod";

const ayahKeyRegex = /^(?:[1-9]|[1-9]\d|10\d|11[0-4]):[1-9]\d{0,2}$/;

export const surahNumberParamSchema = z.object({
  surahNumber: z.coerce.number().int().min(1).max(114),
});

export const juzNumberParamSchema = z.object({
  juzNumber: z.coerce.number().int().min(1).max(30),
});

export const pageNumberParamSchema = z.object({
  pageNumber: z.coerce.number().int().min(1).max(604),
});

export const ayahKeyParamSchema = z.object({
  ayahKey: z.string().regex(ayahKeyRegex, "Invalid ayahKey (e.g. 2:255)"),
});

export const listSurahsQuerySchema = z.object({
  revelationType: z.enum(["makki", "madani"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(114).optional(),
});

export const listAyahsQuerySchema = z.object({
  translation: z.string().trim().optional(),
  tafsir: z.string().trim().optional(),
  transliteration: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const searchQuranQuerySchema = z.object({
  q: z.string().trim().min(1, "Search query is required"),
  translationId: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export const createBookmarkSchema = z
  .object({
    ayahKey: z.string().regex(ayahKeyRegex, "Invalid ayahKey (e.g. 2:255)"),
    tags: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
  })
  .strict();

export const createNoteSchema = z
  .object({
    ayahKey: z.string().regex(ayahKeyRegex, "Invalid ayahKey (e.g. 2:255)"),
    title: z.string().trim().max(120).optional(),
    body: z.string().trim().min(1, "Note body is required").max(4000),
    tags: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
  })
  .strict();

export const updateNoteSchema = z
  .object({
    title: z.string().trim().max(120).optional(),
    body: z.string().trim().min(1).max(4000).optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

export const updateProgressSchema = z
  .object({
    ayahKey: z.string().regex(ayahKeyRegex, "Invalid ayahKey (e.g. 2:255)").optional(),
    surahNumber: z.number().int().min(1).max(114).optional(),
    fromAyah: z.number().int().min(1).max(286).optional(),
    toAyah: z.number().int().min(1).max(286).optional(),
  })
  .strict()
  .refine(
    (d) =>
      Boolean(d.ayahKey) ||
      (d.surahNumber !== undefined &&
        d.fromAyah !== undefined &&
        d.toAyah !== undefined &&
        d.toAyah >= d.fromAyah),
    { message: "Provide ayahKey or valid range (surahNumber, fromAyah, toAyah)" },
  );

export const createKhatamPlanSchema = z
  .object({
    title: z.string().trim().min(2).max(100),
    dailyTargetAyahs: z.number().int().min(1).max(6236),
    reminderTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "reminderTime must be HH:MM")
      .optional(),
    targetEndDate: z.string().datetime().optional(),
  })
  .strict();

export const updateKhatamPlanSchema = z
  .object({
    title: z.string().trim().min(2).max(100).optional(),
    dailyTargetAyahs: z.number().int().min(1).max(6236).optional(),
    completedAyahs: z.number().int().min(0).max(6236).optional(),
    reminderTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "reminderTime must be HH:MM")
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

export const adminEditAyahSchema = z
  .object({
    textUthmani: z.string().trim().min(1).optional(),
    translationId: z.string().trim().optional(),
    translationText: z.string().trim().min(1).optional(),
    reason: z.string().trim().min(3, "Audit reason is required").max(500),
  })
  .strict()
  .refine(
    (d) => Boolean(d.textUthmani) || Boolean(d.translationId && d.translationText),
    { message: "Provide textUthmani or (translationId + translationText)" },
  );
