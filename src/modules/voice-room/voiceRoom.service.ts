import crypto from "crypto";
import { Types } from "mongoose";
import config from "../../config";
import { ERROR_CODES } from "../../config/constants";
import CustomError from "../../helpers/CustomError";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import { AgoraRtcRole, buildAgoraRtcToken, deriveAgoraUid } from "./agoraToken";
import { VoiceParticipantRole } from "./voiceRoom.interface";
import {
  VoiceRoomModel,
  VoiceRoomParticipantModel,
  VoiceRoomReportModel,
} from "./voiceRoom.models";

const isSpeakerRole = (role: VoiceParticipantRole) =>
  role === "host" || role === "co_host" || role === "speaker";

const generateTokenForParticipant = (
  channelName: string,
  agoraUid: number,
  role: VoiceParticipantRole,
) => {
  if (!config.agora.appId || !config.agora.appCertificate) {
    throw new CustomError(
      503,
      "Agora credentials are not configured on the server",
      ERROR_CODES.SERVICE_UNAVAILABLE,
    );
  }

  const agoraRole: AgoraRtcRole = isSpeakerRole(role) ? "publisher" : "subscriber";
  const expiresAt = Math.floor(Date.now() / 1000) + config.agora.tokenExpirySeconds;
  const token = buildAgoraRtcToken({
    appId: config.agora.appId,
    appCertificate: config.agora.appCertificate,
    channelName,
    uid: agoraUid,
    role: agoraRole,
    privilegeExpiredTs: expiresAt,
  });

  return {
    appId: config.agora.appId,
    channelName,
    uid: agoraUid,
    role: agoraRole,
    token,
    expiresAt,
  };
};

const syncRoomCounts = async (roomId: Types.ObjectId) => {
  const [participantCount, speakerCount] = await Promise.all([
    VoiceRoomParticipantModel.countDocuments({ room: roomId, isActive: true }),
    VoiceRoomParticipantModel.countDocuments({
      room: roomId,
      isActive: true,
      role: { $in: ["host", "co_host", "speaker"] },
    }),
  ]);
  await VoiceRoomModel.updateOne(
    { _id: roomId },
    { $set: { participantCount, speakerCount } },
  );
};

export const listRoomsService = async (query: {
  status?: string;
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 50);
  const filter: Record<string, unknown> = {};

  if (query.status) {
    filter.status = query.status;
  } else {
    filter.status = { $in: ["live", "scheduled"] };
  }
  if (query.category) filter.category = query.category;
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: regex }, { subtitle: regex }];
  }

  const [items, total] = await Promise.all([
    VoiceRoomModel.find(filter)
      .select("-bannedUsers")
      .populate("host", "fullName avatar")
      .sort({ status: 1, participantCount: -1, scheduledAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    VoiceRoomModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
};

export const getRoomDetailService = async (roomId: string) => {
  const room = await VoiceRoomModel.findById(roomId)
    .select("-bannedUsers")
    .populate("host", "fullName avatar")
    .lean();

  if (!room) {
    throw new CustomError(404, "Voice room not found", ERROR_CODES.NOT_FOUND);
  }

  const participants = await VoiceRoomParticipantModel.find({
    room: roomId,
    isActive: true,
  })
    .populate("user", "fullName avatar")
    .sort({ role: 1, joinedAt: 1 })
    .lean();

  const speakers = participants.filter((p) => isSpeakerRole(p.role));
  const speakerRequests = participants.filter((p) => !isSpeakerRole(p.role) && p.isHandRaised);
  const listeners = participants.filter((p) => !isSpeakerRole(p.role));

  return {
    room,
    speakers,
    speakerRequests,
    listeners,
  };
};

export const createRoomService = async (
  userId: Types.ObjectId,
  payload: {
    title: string;
    subtitle?: string;
    category: string;
    scheduledAt?: string;
    maxParticipants: number;
    isAudioQualityHd: boolean;
    coverIcon?: string;
  },
) => {
  const isScheduled = Boolean(payload.scheduledAt);
  const channelName = `ibadah_room_${crypto.randomBytes(8).toString("hex")}`;

  const room = await VoiceRoomModel.create({
    title: payload.title,
    subtitle: payload.subtitle,
    category: payload.category,
    host: userId,
    channelName,
    status: isScheduled ? "scheduled" : "live",
    scheduledAt: payload.scheduledAt ? new Date(payload.scheduledAt) : undefined,
    startedAt: isScheduled ? undefined : new Date(),
    maxParticipants: payload.maxParticipants,
    isAudioQualityHd: payload.isAudioQualityHd,
    coverIcon: payload.coverIcon,
    participantCount: isScheduled ? 0 : 1,
    speakerCount: isScheduled ? 0 : 1,
  });

  if (!isScheduled) {
    await VoiceRoomParticipantModel.create({
      room: room._id,
      user: userId,
      agoraUid: deriveAgoraUid(userId.toString()),
      role: "host",
      isMuted: false,
      isActive: true,
    });
  }

  return room;
};

export const joinRoomService = async (userId: Types.ObjectId, roomId: string) => {
  const room = await VoiceRoomModel.findById(roomId);
  if (!room) {
    throw new CustomError(404, "Voice room not found", ERROR_CODES.NOT_FOUND);
  }
  if (room.status !== "live") {
    throw new CustomError(400, "Voice room is not live", ERROR_CODES.BAD_REQUEST);
  }
  if (room.bannedUsers.some((id) => id.equals(userId))) {
    throw new CustomError(403, "You are banned from this room", ERROR_CODES.FORBIDDEN);
  }

  const existing = await VoiceRoomParticipantModel.findOne({
    room: room._id,
    user: userId,
  });

  if (!existing?.isActive && room.participantCount >= room.maxParticipants) {
    throw new CustomError(400, "Voice room is full", ERROR_CODES.BAD_REQUEST);
  }

  const isHost = room.host.equals(userId);
  const role: VoiceParticipantRole = isHost
    ? "host"
    : existing?.role && existing.role !== "host"
      ? existing.role
      : "listener";
  const agoraUid = existing?.agoraUid ?? deriveAgoraUid(userId.toString());

  const participant = await VoiceRoomParticipantModel.findOneAndUpdate(
    { room: room._id, user: userId },
    {
      $set: {
        agoraUid,
        role,
        isActive: true,
        isMuted: isHost ? false : true,
        isHandRaised: false,
        joinedAt: new Date(),
      },
      $unset: { leftAt: 1 },
    },
    { upsert: true, new: true },
  ).lean();

  await syncRoomCounts(room._id);
  const agora = generateTokenForParticipant(room.channelName, agoraUid, role);

  return { participant, agora };
};

export const leaveRoomService = async (userId: Types.ObjectId, roomId: string) => {
  const participant = await VoiceRoomParticipantModel.findOneAndUpdate(
    { room: roomId, user: userId, isActive: true },
    { $set: { isActive: false, isHandRaised: false, leftAt: new Date() } },
    { new: true },
  ).lean();

  if (!participant) {
    throw new CustomError(404, "Active participant not found", ERROR_CODES.NOT_FOUND);
  }

  await syncRoomCounts(new Types.ObjectId(roomId));
  return participant;
};

export const refreshRoomTokenService = async (userId: Types.ObjectId, roomId: string) => {
  const [room, participant] = await Promise.all([
    VoiceRoomModel.findById(roomId).lean(),
    VoiceRoomParticipantModel.findOne({
      room: roomId,
      user: userId,
      isActive: true,
    }).lean(),
  ]);

  if (!room || room.status !== "live") {
    throw new CustomError(404, "Live voice room not found", ERROR_CODES.NOT_FOUND);
  }
  if (!participant) {
    throw new CustomError(403, "Join the room before requesting a token", ERROR_CODES.FORBIDDEN);
  }

  return generateTokenForParticipant(
    room.channelName,
    participant.agoraUid,
    participant.role,
  );
};

export const toggleRaiseHandService = async (userId: Types.ObjectId, roomId: string) => {
  const participant = await VoiceRoomParticipantModel.findOne({
    room: roomId,
    user: userId,
    isActive: true,
  });
  if (!participant) {
    throw new CustomError(404, "Active participant not found", ERROR_CODES.NOT_FOUND);
  }

  participant.isHandRaised = !participant.isHandRaised;
  if (participant.isHandRaised) {
    participant.handRaisedAt = new Date();
  }
  await participant.save();
  return participant;
};

export const toggleMuteService = async (
  actorId: Types.ObjectId,
  roomId: string,
  payload: { targetUserId?: string; isMuted: boolean },
) => {
  const targetId = payload.targetUserId ? new Types.ObjectId(payload.targetUserId) : actorId;
  if (!targetId.equals(actorId)) {
    const actor = await VoiceRoomParticipantModel.findOne({
      room: roomId,
      user: actorId,
      isActive: true,
    }).lean();
    if (!actor || (actor.role !== "host" && actor.role !== "co_host")) {
      throw new CustomError(403, "Only host or co-host can mute others", ERROR_CODES.FORBIDDEN);
    }
  }

  const updated = await VoiceRoomParticipantModel.findOneAndUpdate(
    { room: roomId, user: targetId, isActive: true },
    { $set: { isMuted: payload.isMuted } },
    { new: true },
  ).lean();

  if (!updated) {
    throw new CustomError(404, "Target participant not found", ERROR_CODES.NOT_FOUND);
  }
  return updated;
};

export const updateParticipantRoleService = async (
  actorId: Types.ObjectId,
  roomId: string,
  targetUserId: string,
  role: "co_host" | "speaker" | "listener",
) => {
  const actor = await VoiceRoomParticipantModel.findOne({
    room: roomId,
    user: actorId,
    isActive: true,
  }).lean();

  if (!actor || (actor.role !== "host" && actor.role !== "co_host")) {
    throw new CustomError(
      403,
      "Only host or co-host can change participant roles",
      ERROR_CODES.FORBIDDEN,
    );
  }

  if (role === "co_host" && actor.role !== "host") {
    throw new CustomError(403, "Only host can assign co-host", ERROR_CODES.FORBIDDEN);
  }

  const updated = await VoiceRoomParticipantModel.findOneAndUpdate(
    { room: roomId, user: targetUserId, isActive: true },
    {
      $set: {
        role,
        isHandRaised: false,
        isMuted: role === "listener",
      },
    },
    { new: true },
  ).lean();

  if (!updated) {
    throw new CustomError(404, "Target participant not found", ERROR_CODES.NOT_FOUND);
  }

  await syncRoomCounts(new Types.ObjectId(roomId));
  return updated;
};

export const moderateRoomService = async (
  actorId: Types.ObjectId,
  isAdmin: boolean,
  roomId: string,
  payload: {
    action: "kick" | "ban" | "unban" | "end_room" | "start_room";
    targetUserId?: string;
  },
) => {
  const room = await VoiceRoomModel.findById(roomId);
  if (!room) {
    throw new CustomError(404, "Voice room not found", ERROR_CODES.NOT_FOUND);
  }

  const actorParticipant = await VoiceRoomParticipantModel.findOne({
    room: room._id,
    user: actorId,
    isActive: true,
  }).lean();

  const canModerate =
    isAdmin ||
    room.host.equals(actorId) ||
    actorParticipant?.role === "co_host";

  if (!canModerate) {
    throw new CustomError(403, "Not authorized to moderate this room", ERROR_CODES.FORBIDDEN);
  }

  if (payload.action === "end_room") {
    room.status = "ended";
    room.endedAt = new Date();
    room.participantCount = 0;
    room.speakerCount = 0;
    await room.save();
    await VoiceRoomParticipantModel.updateMany(
      { room: room._id, isActive: true },
      { $set: { isActive: false, leftAt: new Date() } },
    );
    return room;
  }

  if (payload.action === "start_room") {
    if (room.status !== "scheduled") {
      throw new CustomError(400, "Only scheduled rooms can be started", ERROR_CODES.BAD_REQUEST);
    }
    room.status = "live";
    room.startedAt = new Date();
    await room.save();
    return room;
  }

  if (!payload.targetUserId) {
    throw new CustomError(400, "targetUserId is required", ERROR_CODES.BAD_REQUEST);
  }

  const targetId = new Types.ObjectId(payload.targetUserId);
  if (room.host.equals(targetId)) {
    throw new CustomError(400, "Cannot moderate room host", ERROR_CODES.BAD_REQUEST);
  }

  if (payload.action === "kick" || payload.action === "ban") {
    await VoiceRoomParticipantModel.updateOne(
      { room: room._id, user: targetId },
      { $set: { isActive: false, leftAt: new Date() } },
    );
    if (payload.action === "ban") {
      await VoiceRoomModel.updateOne(
        { _id: room._id },
        { $addToSet: { bannedUsers: targetId } },
      );
    }
    await syncRoomCounts(room._id);
  } else if (payload.action === "unban") {
    await VoiceRoomModel.updateOne(
      { _id: room._id },
      { $pull: { bannedUsers: targetId } },
    );
  }

  return VoiceRoomModel.findById(room._id).select("-bannedUsers").lean();
};

export const toggleRoomReminderService = async (
  userId: Types.ObjectId,
  roomId: string,
) => {
  const room = await VoiceRoomModel.findById(roomId);
  if (!room) {
    throw new CustomError(404, "Voice room not found", ERROR_CODES.NOT_FOUND);
  }
  const hasReminder = room.reminders.some((id) => id.equals(userId));
  if (hasReminder) {
    room.reminders = room.reminders.filter((id) => !id.equals(userId));
  } else {
    room.reminders.push(userId);
  }
  await room.save();
  return {
    roomId: room._id,
    isReminderSet: !hasReminder,
    remindersCount: room.reminders.length,
  };
};

export const reportRoomService = async (
  reporterId: Types.ObjectId,
  roomId: string,
  payload: { reportedUserId?: string; reason: string },
) => {
  const exists = await VoiceRoomModel.exists({ _id: roomId });
  if (!exists) {
    throw new CustomError(404, "Voice room not found", ERROR_CODES.NOT_FOUND);
  }
  return VoiceRoomReportModel.create({
    room: roomId,
    reporter: reporterId,
    reportedUser: payload.reportedUserId,
    reason: payload.reason,
  });
};
