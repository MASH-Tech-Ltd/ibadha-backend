import mongoose, { Schema } from "mongoose";
import { slugPlugin } from "../../utils/slug";
import {
  IHadith,
  IHadithBookmark,
  IHadithCollection,
  IHadithNote,
  IHadithProgress,
} from "./hadith.interface";

const hadithCollectionSchema = new Schema<IHadithCollection>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    arabicName: { type: String, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    author: { type: String, trim: true, maxlength: 140 },
    totalHadiths: { type: Number, default: 0, min: 0 },
    description: { type: String, trim: true, maxlength: 500 },
    iconUrl: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

// Slug comes from `name` via slugify in pre middleware when not given.
hadithCollectionSchema.plugin(slugPlugin, { fallback: "collection" });

const hadithSchema = new Schema<IHadith>(
  {
    collectionRef: { type: Schema.Types.ObjectId, ref: "HadithCollection", required: true },
    collectionSlug: { type: String, required: true, lowercase: true, trim: true },
    hadithNumber: { type: Number, required: true, min: 1 },
    bookNumber: { type: Number, min: 1 },
    bookName: { type: String, trim: true },
    chapterName: { type: String, trim: true },
    arabicText: { type: String, required: true },
    translations: {
      en: { type: String },
      bn: { type: String },
      ur: { type: String },
    },
    narrator: { type: String, trim: true },
    grade: {
      type: String,
      enum: ["sahih", "hasan", "daif", "mawdu", "unknown"],
      default: "sahih",
    },
    reference: { type: String, required: true, trim: true },
    audioUrl: { type: String, trim: true },
    tags: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

hadithSchema.index({ collectionSlug: 1, hadithNumber: 1 }, { unique: true });
hadithSchema.index({
  "translations.en": "text",
  "translations.bn": "text",
  arabicText: "text",
  reference: "text",
});

const hadithBookmarkSchema = new Schema<IHadithBookmark>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    hadith: { type: Schema.Types.ObjectId, ref: "Hadith", required: true },
    note: { type: String, trim: true, maxlength: 300 },
    tags: { type: [String], default: [] },
  },
  { timestamps: true, versionKey: false },
);

hadithBookmarkSchema.index({ user: 1, hadith: 1 }, { unique: true });

const hadithNoteSchema = new Schema<IHadithNote>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    hadith: { type: Schema.Types.ObjectId, ref: "Hadith", required: true },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    tags: { type: [String], default: [] },
  },
  { timestamps: true, versionKey: false },
);

hadithNoteSchema.index({ user: 1, updatedAt: -1 });

const hadithProgressSchema = new Schema<IHadithProgress>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    lastCollectionSlug: { type: String },
    lastHadith: { type: Schema.Types.ObjectId, ref: "Hadith" },
    lastHadithNumber: { type: Number },
    readCountToday: { type: Number, default: 0, min: 0 },
    lastReadDate: { type: String },
    totalReadCount: { type: Number, default: 0, min: 0 },
    streakDays: { type: Number, default: 0, min: 0 },
    recentHadiths: [
      {
        hadith: { type: Schema.Types.ObjectId, ref: "Hadith", required: true },
        readAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, versionKey: false },
);

export const HadithCollectionModel =
  (mongoose.models.HadithCollection as mongoose.Model<IHadithCollection>) ||
  mongoose.model<IHadithCollection>("HadithCollection", hadithCollectionSchema);

export const HadithModel =
  (mongoose.models.Hadith as mongoose.Model<IHadith>) ||
  mongoose.model<IHadith>("Hadith", hadithSchema);

export const HadithBookmarkModel =
  (mongoose.models.HadithBookmark as mongoose.Model<IHadithBookmark>) ||
  mongoose.model<IHadithBookmark>("HadithBookmark", hadithBookmarkSchema);

export const HadithNoteModel =
  (mongoose.models.HadithNote as mongoose.Model<IHadithNote>) ||
  mongoose.model<IHadithNote>("HadithNote", hadithNoteSchema);

export const HadithProgressModel =
  (mongoose.models.HadithProgress as mongoose.Model<IHadithProgress>) ||
  mongoose.model<IHadithProgress>("HadithProgress", hadithProgressSchema);
