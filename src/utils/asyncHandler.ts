import type { Request, Response, NextFunction, RequestHandler } from "express";
import fs from "fs";

type AsyncController = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<unknown>;

const removeLocalFile = (file?: Express.Multer.File): void => {
  if (file?.path && fs.existsSync(file.path)) {
    try {
      fs.unlinkSync(file.path);
    } catch {
      // Ignore cleanup errors
    }
  }
};

const cleanupUploadedFiles = (req: Request): void => {
  removeLocalFile(req.file);

  if (Array.isArray(req.files)) {
    req.files.forEach(removeLocalFile);
    return;
  }

  if (req.files && typeof req.files === "object") {
    Object.values(req.files).flat().forEach(removeLocalFile);
  }
};

export const asyncHandler = (fn: AsyncController): RequestHandler => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      cleanupUploadedFiles(req);
      next(error);
    }
  };
};
