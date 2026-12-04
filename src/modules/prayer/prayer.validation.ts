import { z } from "zod";

export const getPrayerTimesQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  tzOffset: z.coerce.number().int().min(-720).max(840).default(360), // Default +6h (Dhaka)
  method: z
    .enum(["karachi", "mwl", "isna", "egypt", "makkah", "tehran", "jafari"])
    .default("karachi"),
  madhab: z.enum(["hanafi", "shafi", "maliki", "hanbali"]).default("hanafi"),
});

export const getMonthlyPrayerQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  year: z.coerce.number().int().min(1970).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  tzOffset: z.coerce.number().int().min(-720).max(840).default(360),
  method: z
    .enum(["karachi", "mwl", "isna", "egypt", "makkah", "tehran", "jafari"])
    .default("karachi"),
  madhab: z.enum(["hanafi", "shafi", "maliki", "hanbali"]).default("hanafi"),
});

export const updatePrayerLogSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  prayer: z.enum(["fajr", "dhuhr", "asr", "maghrib", "isha"]),
  completed: z.boolean(),
});
