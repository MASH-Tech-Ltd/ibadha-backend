import { NextFunction, Request, Response } from "express";
import CustomError from "../helpers/CustomError";
import { ERROR_CODES, UserRole } from "../config/constants";

export const permission =
  (allowedRoles: UserRole[] = []) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user?._id) {
      return next(new CustomError(401, "Unauthorized access", ERROR_CODES.UNAUTHORIZED));
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      return next(
        new CustomError(
          403,
          "You are not authorized to access this resource",
          ERROR_CODES.FORBIDDEN,
        ),
      );
    }

    next();
  };
