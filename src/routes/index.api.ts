import express, { Request, Response } from "express";
import ApiResponse from "../utils/apiResponse";
import { authRoute } from "../modules/auth/auth.route";
import { userRoute } from "../modules/user/user.route";
import { quranRoute } from "../modules/quran/quran.route";
import { audioQuranRoute } from "../modules/audio-quran/audioQuran.route";
import { hadithRoute } from "../modules/hadith/hadith.route";
import { prayerRoute } from "../modules/prayer/prayer.route";
import { qiblaRoute } from "../modules/qibla/qibla.route";
import { tasbihRoute } from "../modules/tasbih/tasbih.route";
import { voiceRoomRoute } from "../modules/voice-room/voiceRoom.route";
import { communityRoute } from "../modules/community/community.route";
import { rankingRoute } from "../modules/ranking/ranking.route";
import { notificationRoute } from "../modules/notification/notification.route";
import { dailyContentRoute } from "../modules/daily-content/dailyContent.route";
import { adminRoute } from "../modules/admin/admin.route";
import { analyticsRoute } from "../modules/analytics/analytics.route";

const router = express.Router();

router.get("/ping", (_req: Request, res: Response) => {
  ApiResponse.sendSuccess(res, 200, "Server is alive", {
    time: new Date().toISOString(),
  });
});

router.use("/auth", authRoute);
router.use("/user", userRoute);
router.use("/quran", quranRoute);
router.use("/audio-quran", audioQuranRoute);
router.use("/hadith", hadithRoute);
router.use("/prayer", prayerRoute);
router.use("/qibla", qiblaRoute);
router.use("/tasbih", tasbihRoute);
router.use("/voice-room", voiceRoomRoute);
router.use("/community", communityRoute);
router.use("/ranking", rankingRoute);
router.use("/notification", notificationRoute);
router.use("/daily-content", dailyContentRoute);
router.use("/admin", adminRoute);
router.use("/analytics", analyticsRoute);

export default router;
