import { Request, Response } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  getAdminAnalyticsSummaryService,
  getMyAnalyticsSummaryService,
  trackEventService,
} from "./analytics.service";

export const trackEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await trackEventService(new Types.ObjectId(String(req.user!._id)), req.body);
  ApiResponse.sendSuccess(res, 201, "Analytics event recorded", event);
});

export const getMyAnalyticsSummary = asyncHandler(async (req: Request, res: Response) => {
  const summary = await getMyAnalyticsSummaryService(new Types.ObjectId(String(req.user!._id)));
  ApiResponse.sendSuccess(res, 200, "User analytics summary fetched", summary);
});

export const getAdminAnalyticsSummary = asyncHandler(
  async (req: Request, res: Response) => {
    const days = Number(req.query.days) || 30;
    const summary = await getAdminAnalyticsSummaryService(days);
    ApiResponse.sendSuccess(res, 200, "Admin analytics summary fetched", summary);
  },
);
