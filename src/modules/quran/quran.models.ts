import mongoose, { Schema } from "mongoose";
import {
  IAyah,
  IAyahTafsir,
  IAyahTranslation,
  IJuz,
  IKhatamPlan,
  IQuranAuditLog,
  IQuranBookmark,
  IQuranDatasetMeta,
  IQuranNote,
  IReadingProgress,
  ISurah,
  ITafsirMeta,
  ITranslationMeta,
} from "./quran.interface";

const surahSchema = new Schema<ISurah>(
  {
    surahNumber: { type: Number, required: true, unique: true, min: 1, max: 114 },
    nameArabic: { type: String, required: true },
    nameSimple: { type: String, required: true },
    nameEnglish: { type: String, required: true },
    nameBangla: { type: String },
    revelationType: { type: String, enum: ["makki", "madani"], required: true, index: true },
    ayahCount: { type: Number, required: true, min: 3, max: 286 },
    revelationOrder: { type: Number },
    pages: { type: [Number], default: [1, 1] },
  },
  { versionKey: false, collection: "surahs" },
);

const ayahSchema = new Schema<IAyah>(
  {
    surahNumber: { type: Number, required: true, min: 1, max: 114 },
    ayahNumber: { type: Number, required: true, min: 1, max: 286 },
    ayahKey: { type: String, required: true, unique: true },
    juz: { type: Number, required: true, min: 1, max: 30, index: true },
    hizb: { type: Number },
    page: { type: Number, required: true, min: 1, index: true },
    textUthmani: { type: String, required: true },
    textSimple: { type: String, required: true },
    sajdah: { type: Boolean, default: false },
  },
  { versionKey: false, collection: "ayahs" },
);
ayahSchema.index({ surahNumber: 1, ayahNumber: 1 }, { unique: true });
ayahSchema.index({ textSimple: "text" });

const juzSchema = new Schema<IJuz>(
  {
    juzNumber: { type: Number, required: true, unique: true, min: 1, max: 30 },
    startAyahKey: { type: String, required: true },
    endAyahKey: { type: String, required: true },
    ayahCount: { type: Number, required: true },
  },
  { versionKey: false, collection: "juzs" },
);

const translationMetaSchema = new Schema<ITranslationMeta>(
  {
    translationId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    author: { type: String, required: true },
    language: { type: String, required: true, index: true },
    source: { type: String, required: true },
    license: { type: String, required: true },
  },
  { versionKey: false, collection: "translations" },
);

const ayahTranslationSchema = new Schema<IAyahTranslation>(
  {
    translationId: { type: String, required: true },
    surahNumber: { type: Number, required: true },
    ayahNumber: { type: Number, required: true },
    ayahKey: { type: String, required: true },
    text: { type: String, required: true },
    transliteration: { type: String },
  },
  { versionKey: false, collection: "ayahTranslations" },
);
ayahTranslationSchema.index({ translationId: 1, ayahKey: 1 }, { unique: true });
ayahTranslationSchema.index({ translationId: 1, surahNumber: 1, ayahNumber: 1 });
ayahTranslationSchema.index({ text: "text" });

const tafsirMetaSchema = new Schema<ITafsirMeta>(
  {
    tafsirId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    author: { type: String, required: true },
    language: { type: String, required: true, index: true },
    source: { type: String, required: true },
    license: { type: String, required: true },
  },
  { versionKey: false, collection: "tafsirs" },
);

const ayahTafsirSchema = new Schema<IAyahTafsir>(
  {
    tafsirId: { type: String, required: true },
    surahNumber: { type: Number, required: true },
    ayahNumber: { type: Number, required: true },
    ayahKey: { type: String, required: true },
    text: { type: String, required: true },
  },
  { versionKey: false, collection: "ayahTafsirs" },
);
ayahTafsirSchema.index({ tafsirId: 1, ayahKey: 1 }, { unique: true });

const quranBookmarkSchema = new Schema<IQuranBookmark>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    surahNumber: { type: Number, required: true },
    ayahNumber: { type: Number, required: true },
    ayahKey: { type: String, required: true },
    tags: [{ type: String, trim: true, lowercase: true }],
  },
  { timestamps: true, versionKey: false, collection: "quranBookmarks" },
);
quranBookmarkSchema.index({ userId: 1, ayahKey: 1 }, { unique: true });
quranBookmarkSchema.index({ userId: 1, tags: 1 });

const quranNoteSchema = new Schema<IQuranNote>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    surahNumber: { type: Number, required: true },
    ayahNumber: { type: Number, required: true },
    ayahKey: { type: String, required: true },
    title: { type: String, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    tags: [{ type: String, trim: true, lowercase: true }],
  },
  { timestamps: true, versionKey: false, collection: "quranNotes" },
);
quranNoteSchema.index({ userId: 1, createdAt: -1 });
quranNoteSchema.index({ userId: 1, tags: 1 });

const readingProgressSchema = new Schema<IReadingProgress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    lastRead: {
      surahNumber: Number,
      ayahNumber: Number,
      ayahKey: String,
      juz: Number,
      page: Number,
      readAt: Date,
    },
    recentReads: [
      {
        surahNumber: { type: Number, required: true },
        ayahNumber: { type: Number, required: true },
        ayahKey: { type: String, required: true },
        juz: { type: Number, required: true },
        page: { type: Number, required: true },
        readAt: { type: Date, default: Date.now },
      },
    ],
    totalAyahsRead: { type: Number, default: 0, min: 0 },
    juzProgress: [
      {
        juzNumber: { type: Number, required: true },
        completedAyahs: { type: Number, default: 0 },
        totalAyahs: { type: Number, required: true },
        percentage: { type: Number, default: 0 },
      },
    ],
  },
  { timestamps: true, versionKey: false, collection: "readingProgress" },
);

const khatamPlanSchema = new Schema<IKhatamPlan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    dailyTargetAyahs: { type: Number, required: true, min: 1, max: 6236 },
    completedAyahs: { type: Number, default: 0, min: 0 },
    totalAyahs: { type: Number, default: 6236 },
    reminderTime: { type: String, trim: true }, // e.g. "06:00"
    isActive: { type: Boolean, default: true },
    startDate: { type: Date, default: Date.now },
    targetEndDate: { type: Date },
  },
  { timestamps: true, versionKey: false, collection: "khatamPlans" },
);

const quranDatasetMetaSchema = new Schema<IQuranDatasetMeta>(
  {
    key: { type: String, required: true, unique: true, default: "primary" },
    source: { type: String, required: true },
    version: { type: Number, required: true, default: 1 },
    license: { type: String, required: true },
    attribution: { type: String },
    importedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false, collection: "quranDatasetMeta" },
);

const quranAuditLogSchema = new Schema<IQuranAuditLog>(
  {
    adminUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: ["ayah", "translation", "tafsir"], required: true },
    targetKey: { type: String, required: true },
    translationId: { type: String },
    field: { type: String, required: true },
    oldValue: { type: String, required: true },
    newValue: { type: String, required: true },
    reason: { type: String, required: true },
    datasetVersionAfter: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false, collection: "quranAuditLogs" },
);

export const surahModel =
  (mongoose.models.Surah as mongoose.Model<ISurah>) ||
  mongoose.model<ISurah>("Surah", surahSchema);
export const ayahModel =
  (mongoose.models.Ayah as mongoose.Model<IAyah>) ||
  mongoose.model<IAyah>("Ayah", ayahSchema);
export const juzModel =
  (mongoose.models.Juz as mongoose.Model<IJuz>) ||
  mongoose.model<IJuz>("Juz", juzSchema);
export const translationMetaModel =
  (mongoose.models.TranslationMeta as mongoose.Model<ITranslationMeta>) ||
  mongoose.model<ITranslationMeta>("TranslationMeta", translationMetaSchema);
export const ayahTranslationModel =
  (mongoose.models.AyahTranslation as mongoose.Model<IAyahTranslation>) ||
  mongoose.model<IAyahTranslation>("AyahTranslation", ayahTranslationSchema);
export const tafsirMetaModel =
  (mongoose.models.TafsirMeta as mongoose.Model<ITafsirMeta>) ||
  mongoose.model<ITafsirMeta>("TafsirMeta", tafsirMetaSchema);
export const ayahTafsirModel =
  (mongoose.models.AyahTafsir as mongoose.Model<IAyahTafsir>) ||
  mongoose.model<IAyahTafsir>("AyahTafsir", ayahTafsirSchema);
export const quranBookmarkModel =
  (mongoose.models.QuranBookmark as mongoose.Model<IQuranBookmark>) ||
  mongoose.model<IQuranBookmark>("QuranBookmark", quranBookmarkSchema);
export const quranNoteModel =
  (mongoose.models.QuranNote as mongoose.Model<IQuranNote>) ||
  mongoose.model<IQuranNote>("QuranNote", quranNoteSchema);
export const readingProgressModel =
  (mongoose.models.ReadingProgress as mongoose.Model<IReadingProgress>) ||
  mongoose.model<IReadingProgress>("ReadingProgress", readingProgressSchema);
export const khatamPlanModel =
  (mongoose.models.KhatamPlan as mongoose.Model<IKhatamPlan>) ||
  mongoose.model<IKhatamPlan>("KhatamPlan", khatamPlanSchema);
export const quranDatasetMetaModel =
  (mongoose.models.QuranDatasetMeta as mongoose.Model<IQuranDatasetMeta>) ||
  mongoose.model<IQuranDatasetMeta>("QuranDatasetMeta", quranDatasetMetaSchema);
export const quranAuditLogModel =
  (mongoose.models.QuranAuditLog as mongoose.Model<IQuranAuditLog>) ||
  mongoose.model<IQuranAuditLog>("QuranAuditLog", quranAuditLogSchema);
