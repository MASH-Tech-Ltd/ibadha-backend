import { Document, Types } from "mongoose";

export interface IReciter extends Document {
  _id: Types.ObjectId;
  name: string;
  arabicName?: string;
  slug: string;
  avatarUrl?: string;
  country?: string;
  style: "murattal" | "mujawwad" | "muallim";
  bitrate?: number;
  audioBaseUrl?: string;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAyahTiming {
  ayahNumber: number;
  startMs: number;
  endMs: number;
}

export interface ISurahAudio extends Document {
  _id: Types.ObjectId;
  reciter: Types.ObjectId;
  surahNumber: number;
  surahName: string;
  arabicName?: string;
  durationSeconds: number;
  audioUrl: string;
  fileSizeBytes?: number;
  ayahTimings: IAyahTiming[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAudioProgress extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  reciter: Types.ObjectId;
  surahNumber: number;
  positionSeconds: number;
  durationSeconds: number;
  progressPercent: number;
  isCompleted: boolean;
  lastPlayedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAudioBookmark extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  reciter: Types.ObjectId;
  surahNumber: number;
  positionSeconds: number;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}
