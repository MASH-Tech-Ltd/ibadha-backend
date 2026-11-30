import express, { Request, Response } from "express";
import ApiResponse from "../utils/apiResponse";
import { authRoute } from "../modules/auth/auth.route";
import { userRoute } from "../modules/user/user.route";
import { quranRoute } from "../modules/quran/quran.route";

const router = express.Router();

router.get("/ping", (_req: Request, res: Response) => {
  ApiResponse.sendSuccess(res, 200, "Server is alive", {
    time: new Date().toISOString(),
  });
});

router.use("/auth", authRoute);
router.use("/user", userRoute);
router.use("/quran", quranRoute);

export default router;
