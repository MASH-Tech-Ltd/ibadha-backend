import mongoose, { Schema } from "mongoose";
import { IDailyContent } from "./dailyContent.interface";

const dailyContentSchema = new Schema<IDailyContent>(
  {
    type: {
      type: String,
      enum: ["verse", "hadith", "reminder", "quote"],
      required: true,
    },
    scheduledDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
    arabicText: { type: String, trim: true },
    translations: {
      en: { type: String, required: true, trim: true },
      bn: { type: String, trim: true },
      ur: { type: String, trim: true },
    },
    reference: { type: String, required: true, trim: true, maxlength: 200 },
    author: { type: String, trim: true, maxlength: 140 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

dailyContentSchema.index({ type: 1, scheduledDate: 1, isActive: 1 });

export const DailyContentModel =
  (mongoose.models.DailyContent as mongoose.Model<IDailyContent>) ||
  mongoose.model<IDailyContent>("DailyContent", dailyContentSchema);
