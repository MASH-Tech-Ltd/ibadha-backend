import type { NextFunction, Request, Response } from "express";
import mongoSanitize from "express-mongo-sanitize";

export const sanitizeRequest = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  if (req.body && typeof req.body === "object") {
    mongoSanitize.sanitize(req.body);
  }
  if (req.params && typeof req.params === "object") {
    mongoSanitize.sanitize(req.params);
  }
  if (req.query && typeof req.query === "object") {
    mongoSanitize.sanitize(req.query as Record<string, unknown>);
  }
  next();
};
