import mongoose, { Schema } from "mongoose";
import {
  IVoiceRoom,
  IVoiceRoomParticipant,
  IVoiceRoomReport,
} from "./voiceRoom.interface";

const voiceRoomSchema = new Schema<IVoiceRoom>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    subtitle: { type: String, trim: true, maxlength: 240 },
    category: {
      type: String,
      enum: [
        "quran_tafsir",
        "hifz_revision",
        "islamic_discussion",
        "youth_talk",
        "seerah",
        "general",
      ],
      default: "general",
    },
    host: { type: Schema.Types.ObjectId, ref: "User", required: true },
    channelName: { type: String, required: true, unique: true, trim: true },
    status: {
      type: String,
      enum: ["live", "scheduled", "ended"],
      default: "live",
    },
    scheduledAt: { type: Date },
    startedAt: { type: Date },
    endedAt: { type: Date },
    maxParticipants: { type: Number, default: 200, min: 2, max: 1000 },
    participantCount: { type: Number, default: 0, min: 0 },
    speakerCount: { type: Number, default: 0, min: 0 },
    isAudioQualityHd: { type: Boolean, default: true },
    coverIcon: { type: String, trim: true },
    bannedUsers: [{ type: Schema.Types.ObjectId, ref: "User" }],
    reminders: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true, versionKey: false },
);

voiceRoomSchema.index({ status: 1, category: 1, participantCount: -1 });
voiceRoomSchema.index({ status: 1, scheduledAt: 1 });

const voiceRoomParticipantSchema = new Schema<IVoiceRoomParticipant>(
  {
    room: { type: Schema.Types.ObjectId, ref: "VoiceRoom", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    agoraUid: { type: Number, required: true },
    role: {
      type: String,
      enum: ["host", "co_host", "speaker", "listener"],
      default: "listener",
    },
    isMuted: { type: Boolean, default: true },
    isHandRaised: { type: Boolean, default: false },
    handRaisedAt: { type: Date },
    isActive: { type: Boolean, default: true },
    joinedAt: { type: Date, default: Date.now },
    leftAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

voiceRoomParticipantSchema.index({ room: 1, user: 1 }, { unique: true });
voiceRoomParticipantSchema.index({ room: 1, isActive: 1, role: 1 });

const voiceRoomReportSchema = new Schema<IVoiceRoomReport>(
  {
    room: { type: Schema.Types.ObjectId, ref: "VoiceRoom", required: true },
    reporter: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reportedUser: { type: Schema.Types.ObjectId, ref: "User" },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["pending", "reviewed", "resolved"],
      default: "pending",
    },
  },
  { timestamps: true, versionKey: false },
);

export const VoiceRoomModel =
  (mongoose.models.VoiceRoom as mongoose.Model<IVoiceRoom>) ||
  mongoose.model<IVoiceRoom>("VoiceRoom", voiceRoomSchema);

export const VoiceRoomParticipantModel =
  (mongoose.models.VoiceRoomParticipant as mongoose.Model<IVoiceRoomParticipant>) ||
  mongoose.model<IVoiceRoomParticipant>(
    "VoiceRoomParticipant",
    voiceRoomParticipantSchema,
  );

export const VoiceRoomReportModel =
  (mongoose.models.VoiceRoomReport as mongoose.Model<IVoiceRoomReport>) ||
  mongoose.model<IVoiceRoomReport>("VoiceRoomReport", voiceRoomReportSchema);
