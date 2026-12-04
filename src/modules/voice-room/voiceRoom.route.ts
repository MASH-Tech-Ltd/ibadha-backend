import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import { rateLimiter } from "../../middleware/rateLimiter.middleware";
import {
  validateParams,
  validateQuery,
  validateRequest,
} from "../../middleware/validateRequest.middleware";
import {
  createRoom,
  getRoomDetail,
  joinRoom,
  leaveRoom,
  listRooms,
  moderateRoom,
  refreshRoomToken,
  reportRoom,
  toggleMute,
  toggleRaiseHand,
  toggleRoomReminder,
  updateParticipantRole,
} from "./voiceRoom.controller";
import {
  createRoomSchema,
  listRoomsQuerySchema,
  moderateRoomSchema,
  reportRoomSchema,
  roomIdParamSchema,
  roomUserParamSchema,
  toggleMuteSchema,
  updateParticipantRoleSchema,
} from "./voiceRoom.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const createLimiter = rateLimiter(15, 20, "Too many rooms created", "voice-create:");
const tokenLimiter = rateLimiter(5, 60, "Too many Agora token requests", "voice-token:");

// Public listing
router.get("/rooms", validateQuery(listRoomsQuerySchema), listRooms);

// Authenticated room operations
router.get("/rooms/:roomId", authGuard, userOrAdmin, validateParams(roomIdParamSchema), getRoomDetail);
router.post(
  "/rooms",
  authGuard,
  userOrAdmin,
  createLimiter,
  validateRequest(createRoomSchema),
  createRoom,
);
router.post(
  "/rooms/:roomId/join",
  authGuard,
  userOrAdmin,
  tokenLimiter,
  validateParams(roomIdParamSchema),
  joinRoom,
);
router.post(
  "/rooms/:roomId/leave",
  authGuard,
  userOrAdmin,
  validateParams(roomIdParamSchema),
  leaveRoom,
);
router.post(
  "/rooms/:roomId/token",
  authGuard,
  userOrAdmin,
  tokenLimiter,
  validateParams(roomIdParamSchema),
  refreshRoomToken,
);
router.post(
  "/rooms/:roomId/raise-hand",
  authGuard,
  userOrAdmin,
  validateParams(roomIdParamSchema),
  toggleRaiseHand,
);
router.patch(
  "/rooms/:roomId/mute",
  authGuard,
  userOrAdmin,
  validateParams(roomIdParamSchema),
  validateRequest(toggleMuteSchema),
  toggleMute,
);
router.patch(
  "/rooms/:roomId/participants/:userId/role",
  authGuard,
  userOrAdmin,
  validateParams(roomUserParamSchema),
  validateRequest(updateParticipantRoleSchema),
  updateParticipantRole,
);
router.post(
  "/rooms/:roomId/moderate",
  authGuard,
  userOrAdmin,
  validateParams(roomIdParamSchema),
  validateRequest(moderateRoomSchema),
  moderateRoom,
);
router.post(
  "/rooms/:roomId/reminder",
  authGuard,
  userOrAdmin,
  validateParams(roomIdParamSchema),
  toggleRoomReminder,
);
router.post(
  "/rooms/:roomId/report",
  authGuard,
  userOrAdmin,
  validateParams(roomIdParamSchema),
  validateRequest(reportRoomSchema),
  reportRoom,
);

export const voiceRoomRoute = router;
