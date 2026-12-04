import { Document, Types } from "mongoose";

export type VoiceRoomCategory =
  | "quran_tafsir"
  | "hifz_revision"
  | "islamic_discussion"
  | "youth_talk"
  | "seerah"
  | "general";

export type VoiceRoomStatus = "live" | "scheduled" | "ended";

export type VoiceParticipantRole = "host" | "co_host" | "speaker" | "listener";

export interface IVoiceRoom extends Document {
  _id: Types.ObjectId;
  title: string;
  subtitle?: string;
  category: VoiceRoomCategory;
  host: Types.ObjectId;
  channelName: string;
  status: VoiceRoomStatus;
  scheduledAt?: Date;
  startedAt?: Date;
  endedAt?: Date;
  maxParticipants: number;
  participantCount: number;
  speakerCount: number;
  isAudioQualityHd: boolean;
  coverIcon?: string;
  bannedUsers: Types.ObjectId[];
  reminders: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IVoiceRoomParticipant extends Document {
  _id: Types.ObjectId;
  room: Types.ObjectId;
  user: Types.ObjectId;
  agoraUid: number;
  role: VoiceParticipantRole;
  isMuted: boolean;
  isHandRaised: boolean;
  handRaisedAt?: Date;
  isActive: boolean;
  joinedAt: Date;
  leftAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IVoiceRoomReport extends Document {
  _id: Types.ObjectId;
  room: Types.ObjectId;
  reporter: Types.ObjectId;
  reportedUser?: Types.ObjectId;
  reason: string;
  status: "pending" | "reviewed" | "resolved";
  createdAt: Date;
  updatedAt: Date;
}
