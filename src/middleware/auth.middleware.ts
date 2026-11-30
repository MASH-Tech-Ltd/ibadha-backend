import { NextFunction, Request, Response } from "express";
import CustomError from "../helpers/CustomError";
import { ERROR_CODES } from "../config/constants";
import { verifyAccessToken } from "../utils/token";
import { userModel } from "../modules/user/user.models";

export const authGuard = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const accessToken =
      authHeader && authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : undefined;

    if (!accessToken) {
      throw new CustomError(401, "Access token not found", ERROR_CODES.UNAUTHORIZED);
    }

    const decoded = verifyAccessToken(accessToken);
    if (!decoded?.userId) {
      throw new CustomError(401, "Invalid access token", ERROR_CODES.TOKEN_INVALID);
    }

    const user = await userModel
      .findById(decoded.userId)
      .select("_id email role status isDeleted +refreshToken")
      .lean();

    if (!user || user.isDeleted) {
      throw new CustomError(401, "User not found", ERROR_CODES.UNAUTHORIZED);
    }

    if (user.status !== "active") {
      throw new CustomError(
        403,
        `Your account is ${user.status}. Access denied.`,
        ERROR_CODES.ACCOUNT_DISABLED,
      );
    }

    if (!user.refreshToken || !Array.isArray(user.refreshToken) || user.refreshToken.length === 0) {
      throw new CustomError(401, "Session expired or logged out", ERROR_CODES.UNAUTHORIZED);
    }

    req.user = {
      _id: user._id,
      ...(user.email ? { email: user.email } : {}),
      role: user.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};
