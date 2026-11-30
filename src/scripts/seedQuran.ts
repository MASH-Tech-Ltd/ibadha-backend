import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { connectDatabase } from "../database/db";
import { normalizeArabicForSearch } from "../utils/arabicNormalize";
import { cache } from "../utils/cache";
import {
  ayahModel,
  ayahTranslationModel,
  juzModel,
  quranDatasetMetaModel,
  surahModel,
  translationMetaModel,
} from "../modules/quran/quran.models";

// Canonical Hafs 'an 'Asim ayah counts per surah (1..114), total = 6236
export const CANONICAL_SURAH_AYAH_COUNTS: readonly number[] = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109,
  123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60,
  34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
  54, 53, 89, 59, 37, 35, 38, 29, 18, 45,
  60, 49, 62, 55, 78, 96, 29, 22, 24, 13,
  14, 11, 11, 18, 12, 12, 30, 52, 52, 44,
  28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
  29, 19, 36, 25, 22, 17, 19, 26, 30, 20,
  15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
  11, 8, 3, 9, 5, 4, 7, 3, 6, 3,
  5, 4, 5, 6,
];

export interface RawSurahInput {
  surahNumber: number;
  nameArabic: string;
  nameSimple: string;
  nameEnglish: string;
  nameBangla?: string;
  revelationType: "makki" | "madani";
  ayahCount: number;
  revelationOrder?: number;
  pages?: [number, number];
}

export interface RawAyahInput {
  surahNumber: number;
  ayahNumber: number;
  juz: number;
  page: number;
  hizb?: number;
  textUthmani: string;
  textSimple?: string;
  sajdah?: boolean;
}

export interface RawQuranDataset {
  meta: {
    source: string;
    version: number;
    license: string;
    attribution?: string;
  };
  surahs: RawSurahInput[];
  ayahs: RawAyahInput[];
}

export const validateQuranDataset = (dataset: RawQuranDataset): void => {
  if (!dataset.meta?.source || !dataset.meta?.license) {
    throw new Error("Dataset metadata (source, license) is required.");
  }

  if (!Array.isArray(dataset.surahs) || dataset.surahs.length !== 114) {
    throw new Error(
      `Invalid surah count: expected 114, got ${dataset.surahs?.length ?? 0}`,
    );
  }

  if (!Array.isArray(dataset.ayahs) || dataset.ayahs.length !== 6236) {
    throw new Error(
      `Invalid total ayah count: expected 6236, got ${dataset.ayahs?.length ?? 0}`,
    );
  }

  const surahNumbers = new Set<number>();
  for (const s of dataset.surahs) {
    if (s.surahNumber < 1 || s.surahNumber > 114) {
      throw new Error(`Invalid surahNumber: ${s.surahNumber}`);
    }
    if (surahNumbers.has(s.surahNumber)) {
      throw new Error(`Duplicate surahNumber: ${s.surahNumber}`);
    }
    surahNumbers.add(s.surahNumber);

    const expectedCount = CANONICAL_SURAH_AYAH_COUNTS[s.surahNumber - 1];
    if (s.ayahCount !== expectedCount) {
      throw new Error(
        `Surah ${s.surahNumber} ayahCount mismatch: expected ${expectedCount}, got ${s.ayahCount}`,
      );
    }
  }

  const perSurahCount = new Map<number, number>();
  const seenKeys = new Set<string>();

  for (const a of dataset.ayahs) {
    if (a.surahNumber < 1 || a.surahNumber > 114) {
      throw new Error(`Invalid ayah surahNumber: ${a.surahNumber}`);
    }
    if (a.juz < 1 || a.juz > 30) {
      throw new Error(`Invalid juz (${a.juz}) on ${a.surahNumber}:${a.ayahNumber}`);
    }
    if (a.page < 1) {
      throw new Error(`Invalid page (${a.page}) on ${a.surahNumber}:${a.ayahNumber}`);
    }
    if (!a.textUthmani || !a.textUthmani.trim()) {
      throw new Error(`Missing textUthmani on ${a.surahNumber}:${a.ayahNumber}`);
    }

    const key = `${a.surahNumber}:${a.ayahNumber}`;
    if (seenKeys.has(key)) {
      throw new Error(`Duplicate ayahKey: ${key}`);
    }
    seenKeys.add(key);
    perSurahCount.set(a.surahNumber, (perSurahCount.get(a.surahNumber) ?? 0) + 1);
  }

  for (let i = 1; i <= 114; i++) {
    const expected = CANONICAL_SURAH_AYAH_COUNTS[i - 1];
    const actual = perSurahCount.get(i) ?? 0;
    if (actual !== expected) {
      throw new Error(
        `Ayah count mismatch for Surah ${i}: expected ${expected}, found ${actual}`,
      );
    }
  }
};

interface AlQuranCloudSurah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  ayahs: Array<{
    numberInSurah: number;
    text: string;
    juz: number;
    page: number;
    hizbQuarter?: number;
    sajda?: boolean | { id: number };
  }>;
}

interface AlQuranCloudResponse {
  code: number;
  data: {
    surahs: AlQuranCloudSurah[];
  };
}

// Fetch verified Arabic Uthmani + Bangla translation from AlQuran Cloud public API
const fetchQuranFromPublicApi = async (): Promise<{
  dataset: RawQuranDataset;
  banglaTranslations: Array<{
    translationId: string;
    surahNumber: number;
    ayahNumber: number;
    ayahKey: string;
    text: string;
  }>;
}> => {
  console.log("[QuranSeed] Fetching Arabic (quran-uthmani) and Bangla (bn.bengali) from AlQuran Cloud API...");

  const [arabicRes, banglaRes] = await Promise.all([
    fetch("https://api.alquran.cloud/v1/quran/quran-uthmani"),
    fetch("https://api.alquran.cloud/v1/quran/bn.bengali"),
  ]);

  if (!arabicRes.ok) {
    throw new Error(`Failed to fetch Arabic Quran: HTTP ${arabicRes.status}`);
  }
  if (!banglaRes.ok) {
    throw new Error(`Failed to fetch Bangla translation: HTTP ${banglaRes.status}`);
  }

  const arabicJson = (await arabicRes.json()) as AlQuranCloudResponse;
  const banglaJson = (await banglaRes.json()) as AlQuranCloudResponse;

  const surahs: RawSurahInput[] = [];
  const ayahs: RawAyahInput[] = [];
  const banglaTranslations: Array<{
    translationId: string;
    surahNumber: number;
    ayahNumber: number;
    ayahKey: string;
    text: string;
  }> = [];

  for (const s of arabicJson.data.surahs) {
    const pages = s.ayahs.map((a) => a.page);
    const minPage = Math.min(...pages);
    const maxPage = Math.max(...pages);

    surahs.push({
      surahNumber: s.number,
      nameArabic: s.name,
      nameSimple: s.englishName,
      nameEnglish: s.englishNameTranslation,
      revelationType: s.revelationType.toLowerCase() === "medinan" ? "madani" : "makki",
      ayahCount: s.ayahs.length,
      pages: [minPage, maxPage],
    });

    for (const a of s.ayahs) {
      ayahs.push({
        surahNumber: s.number,
        ayahNumber: a.numberInSurah,
        juz: a.juz,
        page: a.page,
        ...(a.hizbQuarter !== undefined ? { hizb: Math.ceil(a.hizbQuarter / 4) } : {}),
        textUthmani: a.text,
        sajdah: Boolean(a.sajda),
      });
    }
  }

  for (const s of banglaJson.data.surahs) {
    for (const a of s.ayahs) {
      banglaTranslations.push({
        translationId: "bn-bengali",
        surahNumber: s.number,
        ayahNumber: a.numberInSurah,
        ayahKey: `${s.number}:${a.numberInSurah}`,
        text: a.text,
      });
    }
  }

  return {
    dataset: {
      meta: {
        source: "AlQuran Cloud API (quran-uthmani & bn.bengali / Tanzil)",
        version: 1,
        license: "Tanzil / AlQuran Cloud Public API",
        attribution: "Arabic: Tanzil Uthmani | Bangla: Muhiuddin Khan (bn.bengali)",
      },
      surahs,
      ayahs,
    },
    banglaTranslations,
  };
};

// Auto-seed Quran data on startup if collections are empty
export const ensureQuranSeeded = async (): Promise<void> => {
  const [surahCount, ayahCount, banglaCount] = await Promise.all([
    surahModel.countDocuments(),
    ayahModel.countDocuments(),
    ayahTranslationModel.countDocuments({ translationId: "bn-bengali" }),
  ]);

  if (surahCount === 114 && ayahCount === 6236 && banglaCount === 6236) {
    console.log("[QuranSeed] Already seeded (114 surahs, 6,236 ayahs, 6,236 bn-bengali).");
    return;
  }

  try {
    const localFile = path.join(process.cwd(), "src", "data", "quran-uthmani.json");
    let dataset: RawQuranDataset;
    let banglaTranslations: Array<{
      translationId: string;
      surahNumber: number;
      ayahNumber: number;
      ayahKey: string;
      text: string;
    }> = [];

    if (fs.existsSync(localFile)) {
      dataset = JSON.parse(fs.readFileSync(localFile, "utf-8")) as RawQuranDataset;
    } else {
      const fetched = await fetchQuranFromPublicApi();
      dataset = fetched.dataset;
      banglaTranslations = fetched.banglaTranslations;
    }

    validateQuranDataset(dataset);

    const ayahsToInsert = dataset.ayahs.map((a) => ({
      ...a,
      ayahKey: `${a.surahNumber}:${a.ayahNumber}`,
      textSimple: a.textSimple?.trim() || normalizeArabicForSearch(a.textUthmani),
    }));

    const juzMap = new Map<
      number,
      { startAyahKey: string; endAyahKey: string; ayahCount: number }
    >();
    for (const a of ayahsToInsert) {
      const current = juzMap.get(a.juz);
      if (!current) {
        juzMap.set(a.juz, {
          startAyahKey: a.ayahKey,
          endAyahKey: a.ayahKey,
          ayahCount: 1,
        });
      } else {
        current.endAyahKey = a.ayahKey;
        current.ayahCount += 1;
      }
    }

    const juzDocs = Array.from(juzMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([juzNumber, info]) => ({ juzNumber, ...info }));

    await Promise.all([
      surahModel.deleteMany({}),
      ayahModel.deleteMany({}),
      juzModel.deleteMany({}),
    ]);

    await surahModel.insertMany(dataset.surahs);
    await ayahModel.insertMany(ayahsToInsert);
    await juzModel.insertMany(juzDocs);

    if (banglaTranslations.length === 6236) {
      await translationMetaModel.findOneAndUpdate(
        { translationId: "bn-bengali" },
        {
          $set: {
            translationId: "bn-bengali",
            name: "Muhiuddin Khan (Bangla)",
            author: "Muhiuddin Khan",
            language: "bn",
            source: "AlQuran Cloud (bn.bengali)",
            license: "Public API",
          },
        },
        { upsert: true },
      );
      await ayahTranslationModel.deleteMany({ translationId: "bn-bengali" });
      await ayahTranslationModel.insertMany(banglaTranslations);
    }

    await quranDatasetMetaModel.findOneAndUpdate(
      { key: "primary" },
      {
        $set: {
          source: dataset.meta.source,
          version: dataset.meta.version || 1,
          license: dataset.meta.license,
          attribution: dataset.meta.attribution,
          importedAt: new Date(),
        },
      },
      { upsert: true },
    );

    cache.flush();
    console.log(
      `[QuranSeed] Seeded 114 surahs, 6,236 Arabic ayahs${
        banglaTranslations.length === 6236 ? ", and 6,236 Bangla translations" : ""
      }.`,
    );
  } catch (error) {
    console.error("[QuranSeed] Auto-seed failed:", error);
  }
};

if (require.main === module) {
  connectDatabase()
    .then(() => ensureQuranSeeded())
    .then(() => mongoose.disconnect())
    .catch((err) => {
      console.error("[Seed] Aborted:", err);
      process.exit(1);
    });
}
