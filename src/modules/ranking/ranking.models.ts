import mongoose, { Schema } from "mongoose";
import { IUserScore } from "./ranking.interface";

const userScoreSchema = new Schema<IUserScore>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    country: { type: String, default: "Bangladesh", trim: true },
    city: { type: String, trim: true },
    totalPoints: { type: Number, default: 0, min: 0 },
    ibadahPoints: { type: Number, default: 0, min: 0 },
    quranPoints: { type: Number, default: 0, min: 0 },
    dhikrPoints: { type: Number, default: 0, min: 0 },
    challengesPoints: { type: Number, default: 0, min: 0 },
    weeklyPoints: { type: Number, default: 0, min: 0 },
    previousRank: { type: Number, min: 1 },
    lastActivityAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

userScoreSchema.index({ totalPoints: -1 });
userScoreSchema.index({ country: 1, totalPoints: -1 });
userScoreSchema.index({ city: 1, totalPoints: -1 });

export const UserScoreModel =
  (mongoose.models.UserScore as mongoose.Model<IUserScore>) ||
  mongoose.model<IUserScore>("UserScore", userScoreSchema);
