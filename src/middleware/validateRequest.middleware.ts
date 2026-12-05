import { ZodError, ZodSchema } from "zod";
import { NextFunction, Request, RequestHandler, Response } from "express";
import CustomError from "../helpers/CustomError";
import { ERROR_CODES } from "../config/constants";
import { removeLocalTempFile } from "./multer.middleware";

const formatZodIssues = (err: ZodError) =>
  err.issues.map((issue) => ({
    field: issue.path.join(".") || "request",
    message: issue.message,
  }));

export const validateRequest = (schema: ZodSchema): RequestHandler => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = await schema.parseAsync(req.body ?? {});
      next();
    } catch (err) {
      removeLocalTempFile(req.file?.path);
      if (err instanceof ZodError) {
        return next(
          new CustomError(
            400,
            "Validation failed",
            ERROR_CODES.VALIDATION_ERROR,
            formatZodIssues(err),
          ),
        );
      }
      next(err);
    }
  };
};

export const validateQuery = (schema: ZodSchema): RequestHandler => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = await schema.parseAsync(req.query ?? {});
      Object.assign(req.query, parsed);
      next();
    } catch (err) {
      removeLocalTempFile(req.file?.path);
      if (err instanceof ZodError) {
        return next(
          new CustomError(
            400,
            "Query validation failed",
            ERROR_CODES.VALIDATION_ERROR,
            formatZodIssues(err),
          ),
        );
      }
      next(err);
    }
  };
};

export const validateParams = (schema: ZodSchema): RequestHandler => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = await schema.parseAsync(req.params ?? {});
      Object.assign(req.params, parsed);
      next();
    } catch (err) {
      removeLocalTempFile(req.file?.path);
      if (err instanceof ZodError) {
        return next(
          new CustomError(
            400,
            "Invalid route parameters",
            ERROR_CODES.VALIDATION_ERROR,
            formatZodIssues(err),
          ),
        );
      }
      next(err);
    }
  };
};
