import mongoose, { Schema } from "mongoose";
import { ITasbihHistory, ITasbihPreset, ITasbihStats } from "./tasbih.interface";

const tasbihPresetSchema = new Schema<ITasbihPreset>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User" },
    arabicText: { type: String, required: true, trim: true, maxlength: 200 },
    transliteration: { type: String, required: true, trim: true, maxlength: 140 },
    translation: { type: String, trim: true, maxlength: 300 },
    targetCount: { type: Number, default: 33, min: 1, max: 10000 },
    isSystem: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

tasbihPresetSchema.index({ isSystem: 1, user: 1, sortOrder: 1 });

const tasbihStatsSchema = new Schema<ITasbihStats>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    dailyGoal: { type: Number, default: 1000, min: 1, max: 100000 },
    todayCount: { type: Number, default: 0, min: 0 },
    todayDate: { type: String },
    totalCount: { type: Number, default: 0, min: 0 },
    streakDays: { type: Number, default: 0, min: 0 },
    lastActiveDate: { type: String },
  },
  { timestamps: true, versionKey: false },
);

const tasbihHistorySchema = new Schema<ITasbihHistory>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    presetId: { type: Schema.Types.ObjectId, ref: "TasbihPreset" },
    dhikrName: { type: String, required: true, trim: true, maxlength: 140 },
    arabicText: { type: String, trim: true, maxlength: 200 },
    count: { type: Number, default: 0, min: 0 },
    targetCount: { type: Number, default: 33, min: 1 },
    completedRounds: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false },
);

tasbihHistorySchema.index({ user: 1, date: -1, dhikrName: 1 });

export const TasbihPresetModel =
  (mongoose.models.TasbihPreset as mongoose.Model<ITasbihPreset>) ||
  mongoose.model<ITasbihPreset>("TasbihPreset", tasbihPresetSchema);

export const TasbihStatsModel =
  (mongoose.models.TasbihStats as mongoose.Model<ITasbihStats>) ||
  mongoose.model<ITasbihStats>("TasbihStats", tasbihStatsSchema);

export const TasbihHistoryModel =
  (mongoose.models.TasbihHistory as mongoose.Model<ITasbihHistory>) ||
  mongoose.model<ITasbihHistory>("TasbihHistory", tasbihHistorySchema);
