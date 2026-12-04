import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import { rateLimiter } from "../../middleware/rateLimiter.middleware";
import { validateQuery, validateRequest } from "../../middleware/validateRequest.middleware";
import { awardPoints, getLeaderboard, getMyRanking } from "./ranking.controller";
import { awardPointsSchema, leaderboardQuerySchema } from "./ranking.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);
const pointsLimiter = rateLimiter(15, 60, "Too many points requests", "ranking-pts:");

router.get(
  "/leaderboard",
  authGuard,
  userOrAdmin,
  validateQuery(leaderboardQuerySchema),
  getLeaderboard,
);
router.get("/me", authGuard, userOrAdmin, getMyRanking);
router.post(
  "/points",
  authGuard,
  userOrAdmin,
  pointsLimiter,
  validateRequest(awardPointsSchema),
  awardPoints,
);

export const rankingRoute = router;
