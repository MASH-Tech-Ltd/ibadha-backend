import { Request, Response } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  createTasbihPresetService,
  deleteTasbihPresetService,
  getTasbihOverviewService,
  listTasbihHistoryService,
  recordTasbihCountService,
  updateDailyGoalService,
} from "./tasbih.service";

const uid = (req: Request) => new Types.ObjectId(String(req.user!._id));

export const getTasbihOverview = asyncHandler(async (req: Request, res: Response) => {
  const overview = await getTasbihOverviewService(uid(req));
  ApiResponse.sendSuccess(res, 200, "Tasbih overview fetched", overview);
});

export const createTasbihPreset = asyncHandler(async (req: Request, res: Response) => {
  const preset = await createTasbihPresetService(uid(req), req.body);
  ApiResponse.sendSuccess(res, 201, "Tasbih preset created", preset);
});

export const deleteTasbihPreset = asyncHandler(async (req: Request, res: Response) => {
  await deleteTasbihPresetService(uid(req), String(req.params.presetId));
  ApiResponse.sendSuccess(res, 200, "Tasbih preset deleted", null);
});

export const recordTasbihCount = asyncHandler(async (req: Request, res: Response) => {
  const result = await recordTasbihCountService(uid(req), req.body);
  ApiResponse.sendSuccess(res, 200, "Tasbih count updated", result);
});

export const updateDailyGoal = asyncHandler(async (req: Request, res: Response) => {
  const stats = await updateDailyGoalService(uid(req), req.body.dailyGoal);
  ApiResponse.sendSuccess(res, 200, "Tasbih daily goal updated", stats);
});

export const listTasbihHistory = asyncHandler(async (req: Request, res: Response) => {
  const result = await listTasbihHistoryService(
    uid(req),
    Number(req.query.page) || 1,
    Number(req.query.limit) || 20,
  );
  ApiResponse.sendSuccess(res, 200, "Tasbih history fetched", result.items, result.meta);
});
