import { Request, Response } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";
import ApiResponse from "../../utils/apiResponse";
import {
  awardPointsService,
  getLeaderboardService,
  getMyRankingService,
} from "./ranking.service";

const uid = (req: Request) => new Types.ObjectId(String(req.user!._id));

export const getLeaderboard = asyncHandler(async (req: Request, res: Response) => {
  const result = await getLeaderboardService(uid(req), req.query as never);
  ApiResponse.sendSuccess(
    res,
    200,
    "Leaderboard fetched",
    {
      top3: result.top3,
      entries: result.entries,
      categoryCounts: result.categoryCounts,
    },
    result.meta,
  );
});

export const getMyRanking = asyncHandler(async (req: Request, res: Response) => {
  const ranking = await getMyRankingService(uid(req));
  ApiResponse.sendSuccess(res, 200, "User ranking fetched", ranking);
});

export const awardPoints = asyncHandler(async (req: Request, res: Response) => {
  const updated = await awardPointsService(
    uid(req),
    req.body.category,
    req.body.points,
  );
  ApiResponse.sendSuccess(res, 200, "Points awarded", updated);
});
