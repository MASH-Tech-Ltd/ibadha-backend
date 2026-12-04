import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  adminCreateDailyContentService,
  adminDeleteDailyContentService,
  adminUpdateDailyContentService,
  getTodayDailyContentService,
  listDailyContentService,
} from "./dailyContent.service";

export const getTodayDailyContent = asyncHandler(async (_req: Request, res: Response) => {
  const content = await getTodayDailyContentService();
  ApiResponse.sendSuccess(res, 200, "Today's daily content fetched", content);
});

export const listDailyContent = asyncHandler(async (req: Request, res: Response) => {
  const result = await listDailyContentService(req.query as never);
  ApiResponse.sendSuccess(res, 200, "Daily content list fetched", result.items, result.meta);
});

export const adminCreateDailyContent = asyncHandler(async (req: Request, res: Response) => {
  const created = await adminCreateDailyContentService(req.body);
  ApiResponse.sendSuccess(res, 201, "Daily content created", created);
});

export const adminUpdateDailyContent = asyncHandler(async (req: Request, res: Response) => {
  const updated = await adminUpdateDailyContentService(
    String(req.params.contentId),
    req.body,
  );
  ApiResponse.sendSuccess(res, 200, "Daily content updated", updated);
});

export const adminDeleteDailyContent = asyncHandler(async (req: Request, res: Response) => {
  await adminDeleteDailyContentService(String(req.params.contentId));
  ApiResponse.sendSuccess(res, 200, "Daily content deleted", null);
});
