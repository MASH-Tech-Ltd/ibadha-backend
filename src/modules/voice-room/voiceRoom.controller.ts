import { Request, Response } from "express";
import { Types } from "mongoose";
import { ROLES } from "../../config/constants";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  createRoomService,
  getRoomDetailService,
  joinRoomService,
  leaveRoomService,
  listRoomsService,
  moderateRoomService,
  refreshRoomTokenService,
  reportRoomService,
  toggleMuteService,
  toggleRaiseHandService,
  toggleRoomReminderService,
  updateParticipantRoleService,
} from "./voiceRoom.service";

export const listRooms = asyncHandler(async (req: Request, res: Response) => {
  const result = await listRoomsService(req.query as Record<string, never>);
  ApiResponse.sendSuccess(res, 200, "Voice rooms fetched", result.items, result.meta);
});

export const getRoomDetail = asyncHandler(async (req: Request, res: Response) => {
  const detail = await getRoomDetailService(String(req.params.roomId));
  ApiResponse.sendSuccess(res, 200, "Voice room detail fetched", detail);
});

const uid = (req: Request) => new Types.ObjectId(String(req.user!._id));

export const createRoom = asyncHandler(async (req: Request, res: Response) => {
  const room = await createRoomService(uid(req), req.body);
  ApiResponse.sendSuccess(res, 201, "Voice room created", room);
});

export const joinRoom = asyncHandler(async (req: Request, res: Response) => {
  const data = await joinRoomService(uid(req), String(req.params.roomId));
  ApiResponse.sendSuccess(res, 200, "Joined voice room", data);
});

export const leaveRoom = asyncHandler(async (req: Request, res: Response) => {
  await leaveRoomService(uid(req), String(req.params.roomId));
  ApiResponse.sendSuccess(res, 200, "Left voice room", null);
});

export const refreshRoomToken = asyncHandler(async (req: Request, res: Response) => {
  const agora = await refreshRoomTokenService(uid(req), String(req.params.roomId));
  ApiResponse.sendSuccess(res, 200, "Agora RTC token refreshed", agora);
});

export const toggleRaiseHand = asyncHandler(async (req: Request, res: Response) => {
  const participant = await toggleRaiseHandService(uid(req), String(req.params.roomId));
  ApiResponse.sendSuccess(res, 200, "Hand raise updated", participant);
});

export const toggleMute = asyncHandler(async (req: Request, res: Response) => {
  const participant = await toggleMuteService(
    uid(req),
    String(req.params.roomId),
    req.body,
  );
  ApiResponse.sendSuccess(res, 200, "Mute state updated", participant);
});

export const updateParticipantRole = asyncHandler(async (req: Request, res: Response) => {
  const participant = await updateParticipantRoleService(
    uid(req),
    String(req.params.roomId),
    String(req.params.userId),
    req.body.role,
  );
  ApiResponse.sendSuccess(res, 200, "Participant role updated", participant);
});

export const moderateRoom = asyncHandler(async (req: Request, res: Response) => {
  const result = await moderateRoomService(
    uid(req),
    req.user!.role === ROLES.ADMIN,
    String(req.params.roomId),
    req.body,
  );
  ApiResponse.sendSuccess(res, 200, "Moderation action applied", result);
});

export const toggleRoomReminder = asyncHandler(async (req: Request, res: Response) => {
  const result = await toggleRoomReminderService(uid(req), String(req.params.roomId));
  ApiResponse.sendSuccess(res, 200, "Room reminder updated", result);
});

export const reportRoom = asyncHandler(async (req: Request, res: Response) => {
  const report = await reportRoomService(
    uid(req),
    String(req.params.roomId),
    req.body,
  );
  ApiResponse.sendSuccess(res, 201, "Report submitted", report);
});
