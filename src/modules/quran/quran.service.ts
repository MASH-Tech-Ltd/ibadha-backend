import { Types } from "mongoose";
import CustomError from "../../helpers/CustomError";
import { ERROR_CODES } from "../../config/constants";
import { isArabicQuery, normalizeArabicForSearch } from "../../utils/arabicNormalize";
import { cache } from "../../utils/cache";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import {
  ayahModel,
  ayahTafsirModel,
  ayahTranslationModel,
  juzModel,
  khatamPlanModel,
  quranAuditLogModel,
  quranBookmarkModel,
  quranDatasetMetaModel,
  quranNoteModel,
  readingProgressModel,
  surahModel,
  tafsirMetaModel,
  translationMetaModel,
} from "./quran.models";

const CACHE_TTL = 3600;

// Parse and validate surahNumber:ayahNumber key
const parseAyahKey = (ayahKey: string): { surahNumber: number; ayahNumber: number } => {
  const [s, a] = ayahKey.split(":").map(Number);
  if (!s || !a) {
    throw new CustomError(400, "Invalid ayahKey format", ERROR_CODES.VALIDATION_ERROR);
  }
  return { surahNumber: s, ayahNumber: a };
};

export const quranService = {
  // List all surahs with optional Makki/Madani filter and in-memory cache
  async listSurahs(revelationType?: "makki" | "madani", page?: number, limit?: number) {
    const cacheKey = `quran:surahs:${revelationType || "all"}:${page || 1}:${limit || 114}`;
    const cached = cache.get<{ items: unknown[]; meta: unknown }>(cacheKey);
    if (cached) return cached;

    const { page: p, limit: l, skip } = paginationHelper(page, limit, 114, 114);
    const filter = revelationType ? { revelationType } : {};

    const [items, total] = await Promise.all([
      surahModel.find(filter).sort({ surahNumber: 1 }).skip(skip).limit(l).lean(),
      surahModel.countDocuments(filter),
    ]);

    const result = { items, meta: buildPaginationMeta(p, l, total) };
    cache.set(cacheKey, result, CACHE_TTL);
    return result;
  },

  // Get single surah metadata by surahNumber (cached)
  async getSurahDetail(surahNumber: number) {
    const cacheKey = `quran:surah:${surahNumber}`;
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    const surah = await surahModel.findOne({ surahNumber }).lean();
    if (!surah) {
      throw new CustomError(404, "Surah not found", ERROR_CODES.NOT_FOUND);
    }

    cache.set(cacheKey, surah, CACHE_TTL);
    return surah;
  },

  // Get paginated ayahs of a surah with optional translation, tafsir, and transliteration
  async getSurahAyahs(
    surahNumber: number,
    options: {
      translation?: string | undefined;
      tafsir?: string | undefined;
      transliteration?: boolean | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    const { page: p, limit: l, skip } = paginationHelper(options.page, options.limit, 20, 100);
    const [ayahs, total] = await Promise.all([
      ayahModel
        .find({ surahNumber })
        .sort({ ayahNumber: 1 })
        .skip(skip)
        .limit(l)
        .lean(),
      ayahModel.countDocuments({ surahNumber }),
    ]);

    if (total === 0) {
      throw new CustomError(404, "Surah not found or dataset not seeded", ERROR_CODES.NOT_FOUND);
    }

    const keys = ayahs.map((a) => a.ayahKey);
    const [translations, tafsirs] = await Promise.all([
      options.translation
        ? ayahTranslationModel
            .find({ translationId: options.translation, ayahKey: { $in: keys } })
            .lean()
        : Promise.resolve([]),
      options.tafsir
        ? ayahTafsirModel
            .find({ tafsirId: options.tafsir, ayahKey: { $in: keys } })
            .lean()
        : Promise.resolve([]),
    ]);

    const transMap = new Map(translations.map((t) => [t.ayahKey, t]));
    const tafsirMap = new Map(tafsirs.map((t) => [t.ayahKey, t]));

    const items = ayahs.map((a) => {
      const tr = transMap.get(a.ayahKey);
      const tf = tafsirMap.get(a.ayahKey);
      return {
        ...a,
        ...(tr
          ? {
              translation: {
                translationId: tr.translationId,
                text: tr.text,
                ...(options.transliteration && tr.transliteration
                  ? { transliteration: tr.transliteration }
                  : {}),
              },
            }
          : {}),
        ...(tf ? { tafsir: { tafsirId: tf.tafsirId, text: tf.text } } : {}),
      };
    });

    return { items, meta: buildPaginationMeta(p, l, total) };
  },

  // Get a single ayah by ayahKey (e.g. "2:255") with optional translation and tafsir
  async getAyahByKey(
    ayahKey: string,
    translationId?: string,
    tafsirId?: string,
  ) {
    const ayah = await ayahModel.findOne({ ayahKey }).lean();
    if (!ayah) {
      throw new CustomError(404, "Ayah not found", ERROR_CODES.NOT_FOUND);
    }

    const [translation, tafsir] = await Promise.all([
      translationId
        ? ayahTranslationModel.findOne({ translationId, ayahKey }).lean()
        : Promise.resolve(null),
      tafsirId
        ? ayahTafsirModel.findOne({ tafsirId, ayahKey }).lean()
        : Promise.resolve(null),
    ]);

    return {
      ...ayah,
      ...(translation ? { translation } : {}),
      ...(tafsir ? { tafsir } : {}),
    };
  },

  // List all 30 Juzs (cached)
  async listJuzs() {
    const cacheKey = "quran:juzs";
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    const juzs = await juzModel.find().sort({ juzNumber: 1 }).lean();
    cache.set(cacheKey, juzs, CACHE_TTL);
    return juzs;
  },

  // Get paginated ayahs belonging to a specific Juz
  async getJuzAyahs(juzNumber: number, translationId?: string, page?: number, limit?: number) {
    const { page: p, limit: l, skip } = paginationHelper(page, limit, 20, 100);
    const [ayahs, total] = await Promise.all([
      ayahModel
        .find({ juz: juzNumber })
        .sort({ surahNumber: 1, ayahNumber: 1 })
        .skip(skip)
        .limit(l)
        .lean(),
      ayahModel.countDocuments({ juz: juzNumber }),
    ]);

    if (total === 0) {
      throw new CustomError(404, "Juz not found or dataset not seeded", ERROR_CODES.NOT_FOUND);
    }

    const keys = ayahs.map((a) => a.ayahKey);
    const translations = translationId
      ? await ayahTranslationModel
          .find({ translationId, ayahKey: { $in: keys } })
          .lean()
      : [];
    const transMap = new Map(translations.map((t) => [t.ayahKey, t]));

    const items = ayahs.map((a) => ({
      ...a,
      ...(transMap.has(a.ayahKey) ? { translation: transMap.get(a.ayahKey) } : {}),
    }));

    return { items, meta: buildPaginationMeta(p, l, total) };
  },

  // Get all ayahs on a specific Mushaf page (1..604)
  async getPageAyahs(pageNumber: number, translationId?: string) {
    const ayahs = await ayahModel
      .find({ page: pageNumber })
      .sort({ surahNumber: 1, ayahNumber: 1 })
      .lean();

    if (ayahs.length === 0) {
      throw new CustomError(404, "Mushaf page not found", ERROR_CODES.NOT_FOUND);
    }

    const keys = ayahs.map((a) => a.ayahKey);
    const translations = translationId
      ? await ayahTranslationModel
          .find({ translationId, ayahKey: { $in: keys } })
          .lean()
      : [];
    const transMap = new Map(translations.map((t) => [t.ayahKey, t]));

    return ayahs.map((a) => ({
      ...a,
      ...(transMap.has(a.ayahKey) ? { translation: transMap.get(a.ayahKey) } : {}),
    }));
  },

  // Get Quran category counts (Juz, Surah, Makki, Madani) for Quran home screen
  async getCategories() {
    const cacheKey = "quran:categories";
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    const [totalSurahs, makkiCount, madaniCount, totalJuz] = await Promise.all([
      surahModel.countDocuments(),
      surahModel.countDocuments({ revelationType: "makki" }),
      surahModel.countDocuments({ revelationType: "madani" }),
      juzModel.countDocuments(),
    ]);

    const data = {
      juz: totalJuz || 30,
      surah: totalSurahs || 114,
      makki: makkiCount,
      madani: madaniCount,
    };

    cache.set(cacheKey, data, CACHE_TTL);
    return data;
  },

  // Get Quran home overview (continue reading + recent reads + categories)
  async getOverview(userId: string) {
    const [progress, categories] = await Promise.all([
      readingProgressModel.findOne({ userId }).lean(),
      this.getCategories(),
    ]);

    return {
      continueReading: progress?.lastRead ?? null,
      recentReads: progress?.recentReads ?? [],
      totalAyahsRead: progress?.totalAyahsRead ?? 0,
      categories,
    };
  },

  // List available translations metadata (cached)
  async listTranslations() {
    const cacheKey = "quran:translations";
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    const items = await translationMetaModel.find().lean();
    cache.set(cacheKey, items, CACHE_TTL);
    return items;
  },

  // List available tafsirs metadata (cached)
  async listTafsirs() {
    const cacheKey = "quran:tafsirs";
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    const items = await tafsirMetaModel.find().lean();
    cache.set(cacheKey, items, CACHE_TTL);
    return items;
  },

  // Get current Quran dataset version and attribution metadata for offline sync
  async getDatasetVersion() {
    const meta = await quranDatasetMetaModel.findOne({ key: "primary" }).lean();
    return meta ?? { key: "primary", version: 0, source: "unseeded", license: "N/A" };
  },

  // Search Quran by normalized Arabic text or translation text
  async search(query: string, translationId?: string, page?: number, limit?: number) {
    const { page: p, limit: l, skip } = paginationHelper(page, limit, 20, 50);
    const trimmed = query.trim();

    if (isArabicQuery(trimmed)) {
      const normalized = normalizeArabicForSearch(trimmed);
      const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const filter = { textSimple: { $regex: escaped } };

      const [ayahs, total] = await Promise.all([
        ayahModel
          .find(filter)
          .sort({ surahNumber: 1, ayahNumber: 1 })
          .skip(skip)
          .limit(l)
          .lean(),
        ayahModel.countDocuments(filter),
      ]);

      return {
        mode: "arabic" as const,
        items: ayahs,
        meta: buildPaginationMeta(p, l, total),
      };
    }

    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const translationFilter: Record<string, unknown> = {
      text: { $regex: escaped, $options: "i" },
    };
    if (translationId) {
      translationFilter.translationId = translationId;
    }

    const [translations, total] = await Promise.all([
      ayahTranslationModel
        .find(translationFilter)
        .sort({ surahNumber: 1, ayahNumber: 1 })
        .skip(skip)
        .limit(l)
        .lean(),
      ayahTranslationModel.countDocuments(translationFilter),
    ]);

    const ayahKeys = translations.map((t) => t.ayahKey);
    const ayahs = await ayahModel.find({ ayahKey: { $in: ayahKeys } }).lean();
    const ayahMap = new Map(ayahs.map((a) => [a.ayahKey, a]));

    const items = translations.map((t) => ({
      ...t,
      ayah: ayahMap.get(t.ayahKey) ?? null,
    }));

    return {
      mode: "translation" as const,
      items,
      meta: buildPaginationMeta(p, l, total),
    };
  },

  // ─── Bookmarks ───────────────────────────────────────────────────────────────

  // Create or update an ayah bookmark with tags
  async createBookmark(userId: string, ayahKey: string, tags: string[]) {
    const { surahNumber, ayahNumber } = parseAyahKey(ayahKey);
    const ayah = await ayahModel.findOne({ ayahKey }).select("_id").lean();
    if (!ayah) {
      throw new CustomError(404, "Ayah not found", ERROR_CODES.NOT_FOUND);
    }

    const bookmark = await quranBookmarkModel.findOneAndUpdate(
      { userId, ayahKey },
      { $set: { surahNumber, ayahNumber, tags } },
      { upsert: true, new: true },
    ).lean();

    return bookmark;
  },

  // List user's bookmarks with optional tag filter
  async listBookmarks(userId: string, tag?: string, page?: number, limit?: number) {
    const { page: p, limit: l, skip } = paginationHelper(page, limit, 20, 100);
    const filter: Record<string, unknown> = { userId };
    if (tag) filter.tags = tag.toLowerCase();

    const [items, total] = await Promise.all([
      quranBookmarkModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(l).lean(),
      quranBookmarkModel.countDocuments(filter),
    ]);

    return { items, meta: buildPaginationMeta(p, l, total) };
  },

  // Delete user's bookmark by ayahKey
  async deleteBookmark(userId: string, ayahKey: string) {
    const res = await quranBookmarkModel.deleteOne({ userId, ayahKey });
    if (res.deletedCount === 0) {
      throw new CustomError(404, "Bookmark not found", ERROR_CODES.NOT_FOUND);
    }
  },

  // ─── Notes ───────────────────────────────────────────────────────────────────

  // Create a personal study note on an ayah
  async createNote(
    userId: string,
    input: { ayahKey: string; title?: string; body: string; tags: string[] },
  ) {
    const { surahNumber, ayahNumber } = parseAyahKey(input.ayahKey);
    const ayah = await ayahModel.findOne({ ayahKey: input.ayahKey }).select("_id").lean();
    if (!ayah) {
      throw new CustomError(404, "Ayah not found", ERROR_CODES.NOT_FOUND);
    }

    return quranNoteModel.create({
      userId,
      surahNumber,
      ayahNumber,
      ayahKey: input.ayahKey,
      title: input.title,
      body: input.body,
      tags: input.tags,
    });
  },

  // List user's notes with optional tag filter
  async listNotes(userId: string, tag?: string, page?: number, limit?: number) {
    const { page: p, limit: l, skip } = paginationHelper(page, limit, 20, 100);
    const filter: Record<string, unknown> = { userId };
    if (tag) filter.tags = tag.toLowerCase();

    const [items, total] = await Promise.all([
      quranNoteModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(l).lean(),
      quranNoteModel.countDocuments(filter),
    ]);

    return { items, meta: buildPaginationMeta(p, l, total) };
  },

  // Update an existing user note
  async updateNote(
    userId: string,
    noteId: string,
    payload: { title?: string; body?: string; tags?: string[] },
  ) {
    if (!Types.ObjectId.isValid(noteId)) {
      throw new CustomError(400, "Invalid note ID", ERROR_CODES.VALIDATION_ERROR);
    }

    const note = await quranNoteModel
      .findOneAndUpdate({ _id: noteId, userId }, { $set: payload }, { new: true })
      .lean();
    if (!note) {
      throw new CustomError(404, "Note not found", ERROR_CODES.NOT_FOUND);
    }
    return note;
  },

  // Delete a user note by ID
  async deleteNote(userId: string, noteId: string) {
    if (!Types.ObjectId.isValid(noteId)) {
      throw new CustomError(400, "Invalid note ID", ERROR_CODES.VALIDATION_ERROR);
    }
    const res = await quranNoteModel.deleteOne({ _id: noteId, userId });
    if (res.deletedCount === 0) {
      throw new CustomError(404, "Note not found", ERROR_CODES.NOT_FOUND);
    }
  },

  // Aggregate distinct tags used across user's bookmarks and notes
  async listUserTags(userId: string) {
    const objectId = new Types.ObjectId(userId);
    const [bookmarkTags, noteTags] = await Promise.all([
      quranBookmarkModel.aggregate([
        { $match: { userId: objectId } },
        { $unwind: "$tags" },
        { $group: { _id: "$tags", count: { $sum: 1 } } },
      ]),
      quranNoteModel.aggregate([
        { $match: { userId: objectId } },
        { $unwind: "$tags" },
        { $group: { _id: "$tags", count: { $sum: 1 } } },
      ]),
    ]);

    const merged = new Map<string, number>();
    for (const item of [...bookmarkTags, ...noteTags]) {
      merged.set(item._id, (merged.get(item._id) ?? 0) + item.count);
    }

    return Array.from(merged.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  },

  // ─── Reading Progress & Khatam Planner ───────────────────────────────────────

  // Get user's reading progress (lastRead, recentReads, totalAyahsRead)
  async getReadingProgress(userId: string) {
    const doc = await readingProgressModel.findOne({ userId }).lean();
    return (
      doc ?? {
        userId,
        lastRead: null,
        recentReads: [],
        totalAyahsRead: 0,
        juzProgress: [],
      }
    );
  },

  // Update last-read ayah and prepend to bounded recentReads history
  async updateLastRead(userId: string, ayahKey: string) {
    const ayah = await ayahModel.findOne({ ayahKey }).lean();
    if (!ayah) {
      throw new CustomError(404, "Ayah not found", ERROR_CODES.NOT_FOUND);
    }

    const entry = {
      surahNumber: ayah.surahNumber,
      ayahNumber: ayah.ayahNumber,
      ayahKey: ayah.ayahKey,
      juz: ayah.juz,
      page: ayah.page,
      readAt: new Date(),
    };

    const existing = await readingProgressModel.findOne({ userId });
    if (!existing) {
      return readingProgressModel.create({
        userId,
        lastRead: entry,
        recentReads: [entry],
        totalAyahsRead: 1,
        juzProgress: [],
      });
    }

    const filteredRecent = existing.recentReads
      .filter((r) => r.ayahKey !== ayah.ayahKey)
      .slice(0, 19);

    existing.lastRead = entry;
    existing.recentReads = [entry, ...filteredRecent];
    existing.totalAyahsRead += 1;
    await existing.save();
    return existing;
  },

  // Mark a range of ayahs in a surah as read
  async markReadRange(
    userId: string,
    input: { surahNumber: number; fromAyah: number; toAyah: number },
  ) {
    const count = input.toAyah - input.fromAyah + 1;
    const lastAyah = await ayahModel
      .findOne({ surahNumber: input.surahNumber, ayahNumber: input.toAyah })
      .lean();

    if (!lastAyah) {
      throw new CustomError(404, "Ayah range not found", ERROR_CODES.NOT_FOUND);
    }

    const entry = {
      surahNumber: lastAyah.surahNumber,
      ayahNumber: lastAyah.ayahNumber,
      ayahKey: lastAyah.ayahKey,
      juz: lastAyah.juz,
      page: lastAyah.page,
      readAt: new Date(),
    };

    const doc = await readingProgressModel.findOneAndUpdate(
      { userId },
      {
        $set: { lastRead: entry },
        $inc: { totalAyahsRead: count },
        $push: {
          recentReads: {
            $each: [entry],
            $position: 0,
            $slice: 20,
          },
        },
      },
      { upsert: true, new: true },
    );

    return doc;
  },

  // Create a new Khatam reading plan
  async createKhatamPlan(
    userId: string,
    input: {
      title: string;
      dailyTargetAyahs: number;
      reminderTime?: string;
      targetEndDate?: string;
    },
  ) {
    return khatamPlanModel.create({
      userId,
      title: input.title,
      dailyTargetAyahs: input.dailyTargetAyahs,
      reminderTime: input.reminderTime,
      ...(input.targetEndDate ? { targetEndDate: new Date(input.targetEndDate) } : {}),
    });
  },

  // List user's Khatam plans
  async listKhatamPlans(userId: string) {
    return khatamPlanModel.find({ userId }).sort({ createdAt: -1 }).lean();
  },

  // Update a Khatam plan's target, progress, or reminder
  async updateKhatamPlan(userId: string, planId: string, payload: Record<string, unknown>) {
    if (!Types.ObjectId.isValid(planId)) {
      throw new CustomError(400, "Invalid plan ID", ERROR_CODES.VALIDATION_ERROR);
    }
    const plan = await khatamPlanModel
      .findOneAndUpdate({ _id: planId, userId }, { $set: payload }, { new: true })
      .lean();
    if (!plan) {
      throw new CustomError(404, "Khatam plan not found", ERROR_CODES.NOT_FOUND);
    }
    return plan;
  },

  // Delete a Khatam plan
  async deleteKhatamPlan(userId: string, planId: string) {
    if (!Types.ObjectId.isValid(planId)) {
      throw new CustomError(400, "Invalid plan ID", ERROR_CODES.VALIDATION_ERROR);
    }
    const res = await khatamPlanModel.deleteOne({ _id: planId, userId });
    if (res.deletedCount === 0) {
      throw new CustomError(404, "Khatam plan not found", ERROR_CODES.NOT_FOUND);
    }
  },

  // ─── Admin Audited Edit ──────────────────────────────────────────────────────

  // Admin: edit ayah text or translation with audit trail and dataset version bump
  async adminEditAyah(
    adminUserId: string,
    ayahKey: string,
    input: {
      textUthmani?: string;
      translationId?: string;
      translationText?: string;
      reason: string;
    },
  ) {
    const ayah = await ayahModel.findOne({ ayahKey });
    if (!ayah) {
      throw new CustomError(404, "Ayah not found", ERROR_CODES.NOT_FOUND);
    }

    const meta = await quranDatasetMetaModel.findOneAndUpdate(
      { key: "primary" },
      { $inc: { version: 1 }, $setOnInsert: { source: "manual-admin", license: "verified" } },
      { upsert: true, new: true },
    );

    if (input.textUthmani) {
      const oldVal = ayah.textUthmani;
      ayah.textUthmani = input.textUthmani;
      ayah.textSimple = normalizeArabicForSearch(input.textUthmani);
      await ayah.save();

      await quranAuditLogModel.create({
        adminUserId,
        targetType: "ayah",
        targetKey: ayahKey,
        field: "textUthmani",
        oldValue: oldVal,
        newValue: input.textUthmani,
        reason: input.reason,
        datasetVersionAfter: meta.version,
      });
    }

    if (input.translationId && input.translationText) {
      const tr = await ayahTranslationModel.findOne({
        translationId: input.translationId,
        ayahKey,
      });
      if (!tr) {
        throw new CustomError(404, "Ayah translation not found", ERROR_CODES.NOT_FOUND);
      }
      const oldVal = tr.text;
      tr.text = input.translationText;
      await tr.save();

      await quranAuditLogModel.create({
        adminUserId,
        targetType: "translation",
        targetKey: ayahKey,
        translationId: input.translationId,
        field: "text",
        oldValue: oldVal,
        newValue: input.translationText,
        reason: input.reason,
        datasetVersionAfter: meta.version,
      });
    }

    cache.flush();
    return { ayahKey, datasetVersion: meta.version };
  },
};
