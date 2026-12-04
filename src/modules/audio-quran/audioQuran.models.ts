import mongoose, { Schema } from "mongoose";
import { slugPlugin } from "../../utils/slug";
import {
  IAudioBookmark,
  IAudioProgress,
  IReciter,
  ISurahAudio,
} from "./audioQuran.interface";

const reciterSchema = new Schema<IReciter>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    arabicName: { type: String, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    avatarUrl: { type: String, trim: true },
    country: { type: String, trim: true, maxlength: 80 },
    style: {
      type: String,
      enum: ["murattal", "mujawwad", "muallim"],
      default: "murattal",
    },
    bitrate: { type: Number, default: 128 },
    audioBaseUrl: { type: String, trim: true },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

reciterSchema.index({ isActive: 1, isFeatured: -1, sortOrder: 1 });
// Slug comes from `name` via slugify in pre middleware when not given.
reciterSchema.plugin(slugPlugin, { fallback: "reciter" });

const surahAudioSchema = new Schema<ISurahAudio>(
  {
    reciter: { type: Schema.Types.ObjectId, ref: "Reciter", required: true },
    surahNumber: { type: Number, required: true, min: 1, max: 114 },
    surahName: { type: String, required: true, trim: true },
    arabicName: { type: String, trim: true },
    durationSeconds: { type: Number, required: true, min: 1 },
    audioUrl: { type: String, required: true, trim: true },
    fileSizeBytes: { type: Number, min: 0 },
    ayahTimings: [
      {
        ayahNumber: { type: Number, required: true, min: 1 },
        startMs: { type: Number, required: true, min: 0 },
        endMs: { type: Number, required: true, min: 0 },
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

surahAudioSchema.index({ reciter: 1, surahNumber: 1 }, { unique: true });

const audioProgressSchema = new Schema<IAudioProgress>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reciter: { type: Schema.Types.ObjectId, ref: "Reciter", required: true },
    surahNumber: { type: Number, required: true, min: 1, max: 114 },
    positionSeconds: { type: Number, required: true, min: 0, default: 0 },
    durationSeconds: { type: Number, required: true, min: 1 },
    progressPercent: { type: Number, min: 0, max: 100, default: 0 },
    isCompleted: { type: Boolean, default: false },
    lastPlayedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false },
);

audioProgressSchema.index({ user: 1, reciter: 1, surahNumber: 1 }, { unique: true });
audioProgressSchema.index({ user: 1, lastPlayedAt: -1 });

const audioBookmarkSchema = new Schema<IAudioBookmark>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reciter: { type: Schema.Types.ObjectId, ref: "Reciter", required: true },
    surahNumber: { type: Number, required: true, min: 1, max: 114 },
    positionSeconds: { type: Number, default: 0, min: 0 },
    note: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true, versionKey: false },
);

audioBookmarkSchema.index({ user: 1, reciter: 1, surahNumber: 1 }, { unique: true });

export const ReciterModel =
  (mongoose.models.Reciter as mongoose.Model<IReciter>) ||
  mongoose.model<IReciter>("Reciter", reciterSchema);

export const SurahAudioModel =
  (mongoose.models.SurahAudio as mongoose.Model<ISurahAudio>) ||
  mongoose.model<ISurahAudio>("SurahAudio", surahAudioSchema);

export const AudioProgressModel =
  (mongoose.models.AudioProgress as mongoose.Model<IAudioProgress>) ||
  mongoose.model<IAudioProgress>("AudioProgress", audioProgressSchema);

export const AudioBookmarkModel =
  (mongoose.models.AudioBookmark as mongoose.Model<IAudioBookmark>) ||
  mongoose.model<IAudioBookmark>("AudioBookmark", audioBookmarkSchema);
