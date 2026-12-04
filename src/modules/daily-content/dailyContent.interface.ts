import { Document, Types } from "mongoose";

export type DailyContentType = "verse" | "hadith" | "reminder" | "quote";

export interface IDailyContent extends Document {
  _id: Types.ObjectId;
  type: DailyContentType;
  scheduledDate?: string; // YYYY-MM-DD
  arabicText?: string;
  translations: {
    en: string;
    bn?: string;
    ur?: string;
  };
  reference: string;
  author?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
