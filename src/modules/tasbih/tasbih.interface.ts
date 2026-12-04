import { Document, Types } from "mongoose";

export interface ITasbihPreset extends Document {
  _id: Types.ObjectId;
  user?: Types.ObjectId;
  arabicText: string;
  transliteration: string;
  translation?: string;
  targetCount: number;
  isSystem: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITasbihStats extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  dailyGoal: number;
  todayCount: number;
  todayDate?: string; // YYYY-MM-DD
  totalCount: number;
  streakDays: number;
  lastActiveDate?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITasbihHistory extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  date: string; // YYYY-MM-DD
  presetId?: Types.ObjectId;
  dhikrName: string;
  arabicText?: string;
  count: number;
  targetCount: number;
  completedRounds: number;
  createdAt: Date;
  updatedAt: Date;
}
