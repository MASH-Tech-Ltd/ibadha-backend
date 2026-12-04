import { z } from "zod";

export const leaderboardQuerySchema = z.object({
  scope: z.enum(["global", "country", "nearby"]).default("global"),
  category: z.enum(["ibadah", "quran", "dhikr", "challenges"]).default("ibadah"),
  country: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const awardPointsSchema = z.object({
  category: z.enum(["ibadah", "quran", "dhikr", "challenges"]),
  points: z.coerce.number().int().min(1).max(100),
});
