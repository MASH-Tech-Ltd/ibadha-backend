import type { NextFunction, Request, Response } from "express";
import CustomError from "../helpers/CustomError";
import { ERROR_CODES } from "../config/constants";

export const notFound = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  next(
    new CustomError(
      404,
      `Route not found: ${req.method} ${req.originalUrl}`,
      ERROR_CODES.NOT_FOUND,
    ),
  );
};
