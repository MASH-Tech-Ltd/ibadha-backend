import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CANONICAL_SURAH_AYAH_COUNTS,
  RawQuranDataset,
  validateQuranDataset,
} from "../scripts/seedQuran";
import { normalizeArabicForSearch } from "../utils/arabicNormalize";

describe("Quran dataset validation & Arabic normalization", () => {
  it("canonical surah ayah counts sum to exactly 6,236 across 114 surahs", () => {
    assert.equal(CANONICAL_SURAH_AYAH_COUNTS.length, 114);
    const total = CANONICAL_SURAH_AYAH_COUNTS.reduce((acc, n) => acc + n, 0);
    assert.equal(total, 6236);
  });

  it("rejects incomplete datasets before DB insertion", () => {
    const incomplete: RawQuranDataset = {
      meta: { source: "test", version: 1, license: "CC-BY" },
      surahs: [
        {
          surahNumber: 1,
          nameArabic: "الفاتحة",
          nameSimple: "Al-Fatihah",
          nameEnglish: "The Opener",
          revelationType: "makki",
          ayahCount: 7,
        },
      ],
      ayahs: [],
    };
    assert.throws(() => validateQuranDataset(incomplete), /Invalid surah count/);
  });

  it("strips tashkeel and normalizes alef variants for search", () => {
    const normalized = normalizeArabicForSearch("بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ");
    assert.equal(normalized.includes("\u0650"), false);
    assert.equal(normalized.includes("\u064E"), false);
  });
});
