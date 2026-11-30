import fs from "fs";
import path from "path";
import multer, { FileFilterCallback, MulterError } from "multer";
import type { NextFunction, Request, Response } from "express";
import { AVATAR_MAX_BYTES, AVATAR_MIME_TYPES, ERROR_CODES } from "../config/constants";
import CustomError from "../helpers/CustomError";

const tempDir = path.join(process.cwd(), "public", "temp");

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    cb(null, tempDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 40);
    cb(null, `${safeName}_${Date.now()}${ext}`);
  },
});

const imageFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
): void => {
  if (!AVATAR_MIME_TYPES.includes(file.mimetype as (typeof AVATAR_MIME_TYPES)[number])) {
    return cb(
      new CustomError(400, "Invalid file type", ERROR_CODES.VALIDATION_ERROR, [
        { field: "avatar", message: "Only JPEG, JPG, PNG, and WEBP are allowed" },
      ]),
    );
  }
  cb(null, true);
};

export const upload = multer({
  storage,
  limits: { fileSize: AVATAR_MAX_BYTES },
  fileFilter: imageFileFilter,
});

export const uploadSingle =
  (fieldName = "avatar") =>
  (req: Request, res: Response, next: NextFunction): void => {
    const singleUpload = upload.single(fieldName);
    singleUpload(req, res, (err: unknown) => {
      if (!err) return next();

      if (err instanceof MulterError && err.code === "LIMIT_FILE_SIZE") {
        return next(
          new CustomError(400, "File too large. Maximum size is 5MB", ERROR_CODES.VALIDATION_ERROR, [
            { field: fieldName, message: "Maximum file size is 5MB" },
          ]),
        );
      }

      if (err instanceof CustomError) return next(err);
      const message = err instanceof Error ? err.message : "File upload failed";
      return next(new CustomError(400, message, ERROR_CODES.BAD_REQUEST));
    });
  };
