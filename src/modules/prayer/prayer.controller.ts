import { Request, Response } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  getMonthlyPrayerTimesService,
  getMyPrayerTimesService,
  getPrayerLogsService,
  getPrayerTimesService,
  updatePrayerLogService,
} from "./prayer.service";

export const getPrayerTimes = asyncHandler(async (req: Request, res: Response) => {
  const result = getPrayerTimesService(req.query as never);
  ApiResponse.sendSuccess(res, 200, "Prayer times calculated", result);
});

export const getMonthlyPrayerTimes = asyncHandler(async (req: Request, res: Response) => {
  const result = getMonthlyPrayerTimesService(req.query as never);
  ApiResponse.sendSuccess(res, 200, "Monthly prayer times calculated", result);
});

const uid = (req: Request) => new Types.ObjectId(String(req.user!._id));

export const getMyPrayerTimes = asyncHandler(async (req: Request, res: Response) => {
  const tzOffset = req.query.tzOffset !== undefined ? Number(req.query.tzOffset) : 360;
  const result = await getMyPrayerTimesService(uid(req), tzOffset);
  ApiResponse.sendSuccess(res, 200, "User prayer times fetched", result);
});

export const getPrayerLogs = asyncHandler(async (req: Request, res: Response) => {
  const days = Number(req.query.days) || 7;
  const result = await getPrayerLogsService(uid(req), days);
  ApiResponse.sendSuccess(res, 200, "Prayer logs fetched", result);
});

export const updatePrayerLog = asyncHandler(async (req: Request, res: Response) => {
  const log = await updatePrayerLogService(uid(req), req.body);
  ApiResponse.sendSuccess(res, 200, "Prayer log updated", log);
});
