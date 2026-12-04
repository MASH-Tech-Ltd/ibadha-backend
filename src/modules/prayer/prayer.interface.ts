import { Document, Types } from "mongoose";

export type CalculationMethod =
  | "karachi"
  | "mwl"
  | "isna"
  | "egypt"
  | "makkah"
  | "tehran"
  | "jafari";

export type Madhab = "hanafi" | "shafi" | "maliki" | "hanbali";

export type PrayerName = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export interface IPrayerLog extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  date: string; // YYYY-MM-DD
  fajr: boolean;
  dhuhr: boolean;
  asr: boolean;
  maghrib: boolean;
  isha: boolean;
  completedCount: number;
  createdAt: Date;
  updatedAt: Date;
}
