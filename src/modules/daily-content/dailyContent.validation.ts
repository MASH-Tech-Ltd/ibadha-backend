import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const contentIdParamSchema = z.object({
  contentId: z.string().regex(objectIdRegex, "Invalid contentId"),
});

export const listDailyContentQuerySchema = z.object({
  type: z.enum(["verse", "hadith", "reminder", "quote"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createDailyContentSchema = z.object({
  type: z.enum(["verse", "hadith", "reminder", "quote"]),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  arabicText: z.string().trim().optional(),
  translations: z.object({
    en: z.string().trim().min(1),
    bn: z.string().trim().optional(),
    ur: z.string().trim().optional(),
  }),
  reference: z.string().trim().min(1).max(200),
  author: z.string().trim().max(140).optional(),
});

export const updateDailyContentSchema = createDailyContentSchema.partial().extend({
  isActive: z.boolean().optional(),
});
