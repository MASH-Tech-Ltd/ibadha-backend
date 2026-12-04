import mongoose, { Schema } from "mongoose";
import { IPrayerLog } from "./prayer.interface";

const prayerLogSchema = new Schema<IPrayerLog>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    fajr: { type: Boolean, default: false },
    dhuhr: { type: Boolean, default: false },
    asr: { type: Boolean, default: false },
    maghrib: { type: Boolean, default: false },
    isha: { type: Boolean, default: false },
    completedCount: { type: Number, default: 0, min: 0, max: 5 },
  },
  { timestamps: true, versionKey: false },
);

prayerLogSchema.index({ user: 1, date: 1 }, { unique: true });
prayerLogSchema.index({ user: 1, date: -1 });

export const PrayerLogModel =
  (mongoose.models.PrayerLog as mongoose.Model<IPrayerLog>) ||
  mongoose.model<IPrayerLog>("PrayerLog", prayerLogSchema);
