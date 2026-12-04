import { Document, Types } from "mongoose";

export type NotificationType =
  | "prayer"
  | "quran"
  | "hadith"
  | "community"
  | "voice_room"
  | "ranking"
  | "system";

export interface INotification extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
