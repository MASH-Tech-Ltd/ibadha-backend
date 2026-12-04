import mongoose, { Schema } from "mongoose";
import { IAnalyticsEvent } from "./analytics.interface";

const analyticsEventSchema = new Schema<IAnalyticsEvent>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    module: {
      type: String,
      enum: [
        "quran",
        "audio-quran",
        "hadith",
        "prayer",
        "qibla",
        "tasbih",
        "voice-room",
        "community",
        "ranking",
      ],
      required: true,
    },
    action: { type: String, required: true, trim: true, maxlength: 80 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

analyticsEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });
analyticsEventSchema.index({ module: 1, createdAt: -1 });
analyticsEventSchema.index({ user: 1, createdAt: -1 });

export const AnalyticsEventModel =
  (mongoose.models.AnalyticsEvent as mongoose.Model<IAnalyticsEvent>) ||
  mongoose.model<IAnalyticsEvent>("AnalyticsEvent", analyticsEventSchema);
