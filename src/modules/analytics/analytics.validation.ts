import { z } from "zod";

export const trackEventSchema = z.object({
  module: z.enum([
    "quran",
    "audio-quran",
    "hadith",
    "prayer",
    "qibla",
    "tasbih",
    "voice-room",
    "community",
    "ranking",
  ]),
  action: z.string().trim().min(1).max(80),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const adminAnalyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
});
