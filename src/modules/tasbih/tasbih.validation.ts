import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const presetIdParamSchema = z.object({
  presetId: z.string().regex(objectIdRegex, "Invalid presetId"),
});

export const createPresetSchema = z.object({
  arabicText: z.string().trim().min(1).max(200),
  transliteration: z.string().trim().min(1).max(140),
  translation: z.string().trim().max(300).optional(),
  targetCount: z.coerce.number().int().min(1).max(10000).default(33),
});

export const tasbihCountSchema = z.object({
  presetId: z.string().regex(objectIdRegex).optional(),
  dhikrName: z.string().trim().min(1).max(140).default("SubhanAllah"),
  arabicText: z.string().trim().max(200).optional(),
  delta: z.coerce.number().int().min(-1000).max(1000).default(1),
  targetCount: z.coerce.number().int().min(1).max(10000).default(99),
});

export const updateDailyGoalSchema = z.object({
  dailyGoal: z.coerce.number().int().min(1).max(100000),
});

export const listHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
