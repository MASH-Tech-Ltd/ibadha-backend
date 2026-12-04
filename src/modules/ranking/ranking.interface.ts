import { Document, Types } from "mongoose";

export type RankingScope = "global" | "country" | "nearby";
export type RankingCategory = "ibadah" | "quran" | "dhikr" | "challenges";

export interface IUserScore extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  country: string;
  city?: string;
  totalPoints: number;
  ibadahPoints: number;
  quranPoints: number;
  dhikrPoints: number;
  challengesPoints: number;
  weeklyPoints: number;
  previousRank?: number;
  lastActivityAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
