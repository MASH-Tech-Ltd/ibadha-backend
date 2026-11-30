import fs from "fs";
import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import CustomError from "./CustomError";
import { ERROR_CODES } from "../config/constants";
import config from "../config";

const cleanupTempFiles = (req: Request): void => {
  if (req.file?.path && fs.existsSync(req.file.path)) {
    try {
      fs.unlinkSync(req.file.path);
    } catch {
      // Ignore cleanup errors
    }
  }
};

export const globalErrorHandler = (
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): Response => {
  cleanupTempFiles(req);

  let err: CustomError =
    error instanceof CustomError
      ? error
      : new CustomError(
          500,
          error.message || "Internal server error",
          ERROR_CODES.INTERNAL_ERROR,
        );

  if (error instanceof SyntaxError && (error as { type?: string }).type === "entity.parse.failed") {
    err = new CustomError(400, "Invalid JSON payload", ERROR_CODES.BAD_REQUEST);
  } else if (error instanceof jwt.TokenExpiredError) {
    err = new CustomError(401, "Token expired", ERROR_CODES.TOKEN_EXPIRED);
  } else if (error instanceof jwt.JsonWebTokenError) {
    err = new CustomError(401, "Invalid token", ERROR_CODES.TOKEN_INVALID);
  } else if (error.name === "ValidationError") {
    const mongooseErr = error as mongoose.Error.ValidationError;
    const errors = Object.values(mongooseErr.errors).map((el) => ({
      field: el.path,
      message: el.message,
    }));
    err = new CustomError(400, "Validation failed", ERROR_CODES.VALIDATION_ERROR, errors);
  } else if ((error as { code?: number }).code === 11000) {
    const keyValue = (error as { keyValue?: Record<string, unknown> }).keyValue ?? {};
    const field = Object.keys(keyValue)[0] || "field";
    err = new CustomError(
      409,
      `${field} already exists`,
      ERROR_CODES.CONFLICT,
      [{ field, message: `Duplicate value for ${field}` }],
    );
  } else if (error.name === "CastError") {
    const castErr = error as mongoose.Error.CastError;
    err = new CustomError(
      400,
      `Invalid ${castErr.path}`,
      ERROR_CODES.VALIDATION_ERROR,
      [{ field: castErr.path, message: `Invalid value for ${castErr.path}` }],
    );
  }

  if (config.env === "development" && err.statusCode >= 500) {
    console.error("Global Error Handler:", error);
  }

  const payload: {
    success: false;
    message: string;
    errorCode: string;
    errors?: unknown;
  } = {
    success: false,
    message: err.message,
    errorCode: err.errorCode,
  };

  if (err.errors && err.errors.length > 0) {
    payload.errors = err.errors;
  }

  return res.status(err.statusCode).json(payload);
};
