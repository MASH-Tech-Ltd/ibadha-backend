import { Document, Types } from "mongoose";

export interface IHadithCollection extends Document {
  _id: Types.ObjectId;
  name: string;
  arabicName?: string;
  slug: string;
  author?: string;
  totalHadiths: number;
  description?: string;
  iconUrl?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IHadith extends Document {
  _id: Types.ObjectId;
  collectionRef: Types.ObjectId;
  collectionSlug: string;
  hadithNumber: number;
  bookNumber?: number;
  bookName?: string;
  chapterName?: string;
  arabicText: string;
  translations: {
    en?: string;
    bn?: string;
    ur?: string;
  };
  narrator?: string;
  grade: "sahih" | "hasan" | "daif" | "mawdu" | "unknown";
  reference: string;
  audioUrl?: string;
  tags: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IHadithBookmark extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  hadith: Types.ObjectId;
  note?: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IHadithNote extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  hadith: Types.ObjectId;
  content: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IHadithProgress extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  lastCollectionSlug?: string;
  lastHadith?: Types.ObjectId;
  lastHadithNumber?: number;
  readCountToday: number;
  lastReadDate?: string; // YYYY-MM-DD
  totalReadCount: number;
  streakDays: number;
  recentHadiths: Array<{
    hadith: Types.ObjectId;
    readAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}
