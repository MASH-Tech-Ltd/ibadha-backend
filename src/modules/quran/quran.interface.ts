import { Types } from "mongoose";

export type RevelationType = "makki" | "madani";

export interface ISurah {
  _id: Types.ObjectId;
  surahNumber: number;
  nameArabic: string;
  nameSimple: string;
  nameEnglish: string;
  nameBangla?: string;
  revelationType: RevelationType;
  ayahCount: number;
  revelationOrder?: number;
  pages: [number, number];
}

export interface IAyah {
  _id: Types.ObjectId;
  surahNumber: number;
  ayahNumber: number;
  ayahKey: string;
  juz: number;
  hizb?: number;
  page: number;
  textUthmani: string;
  textSimple: string;
  sajdah?: boolean;
}

export interface IJuz {
  _id: Types.ObjectId;
  juzNumber: number;
  startAyahKey: string;
  endAyahKey: string;
  ayahCount: number;
}

export interface ITranslationMeta {
  _id: Types.ObjectId;
  translationId: string;
  name: string;
  author: string;
  language: string;
  source: string;
  license: string;
}

export interface IAyahTranslation {
  _id: Types.ObjectId;
  translationId: string;
  surahNumber: number;
  ayahNumber: number;
  ayahKey: string;
  text: string;
  transliteration?: string;
}

export interface ITafsirMeta {
  _id: Types.ObjectId;
  tafsirId: string;
  name: string;
  author: string;
  language: string;
  source: string;
  license: string;
}

export interface IAyahTafsir {
  _id: Types.ObjectId;
  tafsirId: string;
  surahNumber: number;
  ayahNumber: number;
  ayahKey: string;
  text: string;
}

export interface IQuranBookmark {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  surahNumber: number;
  ayahNumber: number;
  ayahKey: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IQuranNote {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  surahNumber: number;
  ayahNumber: number;
  ayahKey: string;
  title?: string;
  body: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IRecentReadItem {
  surahNumber: number;
  ayahNumber: number;
  ayahKey: string;
  juz: number;
  page: number;
  readAt: Date;
}

export interface IJuzProgressItem {
  juzNumber: number;
  completedAyahs: number;
  totalAyahs: number;
  percentage: number;
}

export interface IReadingProgress {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  lastRead?: IRecentReadItem;
  recentReads: IRecentReadItem[];
  totalAyahsRead: number;
  juzProgress: IJuzProgressItem[];
  updatedAt: Date;
}

export interface IKhatamPlan {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  dailyTargetAyahs: number;
  completedAyahs: number;
  totalAyahs: number;
  reminderTime?: string;
  isActive: boolean;
  startDate: Date;
  targetEndDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IQuranDatasetMeta {
  _id: Types.ObjectId;
  key: string;
  source: string;
  version: number;
  license: string;
  attribution?: string;
  importedAt: Date;
  updatedAt: Date;
}

export interface IQuranAuditLog {
  _id: Types.ObjectId;
  adminUserId: Types.ObjectId;
  targetType: "ayah" | "translation" | "tafsir";
  targetKey: string;
  translationId?: string;
  field: string;
  oldValue: string;
  newValue: string;
  reason: string;
  datasetVersionAfter: number;
  createdAt: Date;
}
