import { Document, Types } from "mongoose";

export type AnalyticsModuleName =
  | "quran"
  | "audio-quran"
  | "hadith"
  | "prayer"
  | "qibla"
  | "tasbih"
  | "voice-room"
  | "community"
  | "ranking";

export interface IAnalyticsEvent extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  module: AnalyticsModuleName;
  action: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}
