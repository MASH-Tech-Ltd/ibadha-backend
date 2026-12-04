import { Types } from "mongoose";
import { buildPaginationMeta, paginationHelper } from "../../utils/pagination";
import { userModel } from "../user/user.models";
import { RankingCategory, RankingScope } from "./ranking.interface";
import { UserScoreModel } from "./ranking.models";

const CATEGORY_FIELD: Record<RankingCategory, string> = {
  ibadah: "totalPoints",
  quran: "quranPoints",
  dhikr: "dhikrPoints",
  challenges: "challengesPoints",
};

export const getLeaderboardService = async (
  userId: Types.ObjectId,
  query: {
    scope: RankingScope;
    category: RankingCategory;
    country?: string;
    page?: number;
    limit?: number;
  },
) => {
  const { page, limit, skip } = paginationHelper(query.page, query.limit, 20, 50);
  const sortField = CATEGORY_FIELD[query.category];

  const hiddenUsers = await userModel
    .find({ "settings.privacy.hideRank": true })
    .select("_id")
    .lean();
  const hiddenIds = hiddenUsers.map((u) => u._id);

  const filter: Record<string, unknown> = {
    user: { $nin: hiddenIds },
  };

  if (query.scope === "country") {
    const me = await userModel.findById(userId).select("country").lean();
    filter.country = query.country ?? me?.country ?? "Bangladesh";
  } else if (query.scope === "nearby") {
    const me = await userModel.findById(userId).select("location.city country").lean();
    if (me?.location?.city) {
      filter.city = me.location.city;
    } else {
      filter.country = me?.country ?? "Bangladesh";
    }
  }

  const [entries, total, top3, ibCount, qCount, dCount, cCount] = await Promise.all([
    UserScoreModel.find(filter)
      .sort({ [sortField]: -1, updatedAt: 1 })
      .skip(skip)
      .limit(limit)
      .populate("user", "fullName avatar country")
      .lean(),
    UserScoreModel.countDocuments(filter),
    UserScoreModel.find(filter)
      .sort({ [sortField]: -1, updatedAt: 1 })
      .limit(3)
      .populate("user", "fullName avatar country")
      .lean(),
    UserScoreModel.countDocuments({ ibadahPoints: { $gt: 0 } }),
    UserScoreModel.countDocuments({ quranPoints: { $gt: 0 } }),
    UserScoreModel.countDocuments({ dhikrPoints: { $gt: 0 } }),
    UserScoreModel.countDocuments({ challengesPoints: { $gt: 0 } }),
  ]);

  return {
    top3,
    entries,
    categoryCounts: {
      ibadah: ibCount,
      quran: qCount,
      dhikr: dCount,
      challenges: cCount,
    },
    meta: buildPaginationMeta(page, limit, total),
  };
};

export const getMyRankingService = async (userId: Types.ObjectId) => {
  const me = await userModel.findById(userId).select("country location.city").lean();
  const existing = await UserScoreModel.findOne({ user: userId }).lean();
  const score =
    existing ??
    (
      await UserScoreModel.create({
        user: userId,
        country: me?.country ?? "Bangladesh",
        city: me?.location?.city,
      })
    ).toObject();

  const aheadCount = await UserScoreModel.countDocuments({
    totalPoints: { $gt: score.totalPoints },
  });
  const currentRank = aheadCount + 1;

  // Find next person directly ahead to compute points needed for next rank
  const nextCompetitor = await UserScoreModel.findOne({
    totalPoints: { $gt: score.totalPoints },
  })
    .sort({ totalPoints: 1 })
    .select("totalPoints")
    .lean();

  const pointsToNextRank = nextCompetitor
    ? Math.max(1, nextCompetitor.totalPoints - score.totalPoints + 1)
    : 0;

  return {
    currentRank,
    previousRank: score.previousRank ?? currentRank,
    rankDelta: (score.previousRank ?? currentRank) - currentRank,
    totalPoints: score.totalPoints,
    weeklyPoints: score.weeklyPoints,
    breakdown: {
      ibadah: score.ibadahPoints,
      quran: score.quranPoints,
      dhikr: score.dhikrPoints,
      challenges: score.challengesPoints,
    },
    nextRank: currentRank > 1 ? currentRank - 1 : 1,
    pointsToNextRank,
  };
};

export const awardPointsService = async (
  userId: Types.ObjectId,
  category: RankingCategory,
  points: number,
) => {
  const me = await userModel.findById(userId).select("country location.city").lean();
  const incFields: Record<string, number> = {
    totalPoints: points,
    weeklyPoints: points,
  };
  if (category === "ibadah") incFields.ibadahPoints = points;
  if (category === "quran") incFields.quranPoints = points;
  if (category === "dhikr") incFields.dhikrPoints = points;
  if (category === "challenges") incFields.challengesPoints = points;

  return UserScoreModel.findOneAndUpdate(
    { user: userId },
    {
      $inc: incFields,
      $set: {
        country: me?.country ?? "Bangladesh",
        ...(me?.location?.city ? { city: me.location.city } : {}),
        lastActivityAt: new Date(),
      },
    },
    { upsert: true, new: true },
  ).lean();
};
