import { Request, Response } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import { calculateQiblaDirection, getMyQiblaService } from "./qibla.service";

export const getQiblaDirection = asyncHandler(async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const result = calculateQiblaDirection(lat, lng);
  ApiResponse.sendSuccess(res, 200, "Qibla direction calculated", result);
});

export const getMyQiblaDirection = asyncHandler(async (req: Request, res: Response) => {
  const result = await getMyQiblaService(new Types.ObjectId(String(req.user!._id)));
  ApiResponse.sendSuccess(res, 200, "User Qibla direction fetched", result);
});
