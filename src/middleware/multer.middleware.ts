import fs from "fs";
import path from "path";
import multer, { FileFilterCallback, MulterError } from "multer";
import type { NextFunction, Request, Response } from "express";
import { AVATAR_MAX_BYTES, AVATAR_MIME_TYPES, ERROR_CODES } from "../config/constants";
import CustomError from "../helpers/CustomError";

const tempDir = path.join(process.cwd(), "public", "temp");
const TEMP_FILE_TTL_MS = 30 * 60 * 1000; // 30 minutes max TTL for temp uploads

export const removeLocalTempFile = (filePath?: string): void => {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup errors
    }
  }
};

export const cleanupExpiredTempFiles = (maxAgeMs = TEMP_FILE_TTL_MS): void => {
  if (!fs.existsSync(tempDir)) return;
  const now = Date.now();
  try {
    for (const entry of fs.readdirSync(tempDir)) {
      const fullPath = path.join(tempDir, entry);
      const stat = fs.statSync(fullPath);
      if (stat.isFile() && now - stat.mtimeMs > maxAgeMs) {
        removeLocalTempFile(fullPath);
      }
    }
  } catch {
    // Ignore sweep errors
  }
};

// Sweep expired temp files every 10 minutes without blocking process exit
const sweepTimer = setInterval(() => cleanupExpiredTempFiles(), 10 * 60 * 1000);
sweepTimer.unref();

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

const AUDIO_MAX_BYTES = 50 * 1024 * 1024; // 50 MB
const AUDIO_MIME_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "audio/webm",
  "audio/wav",
  "audio/x-wav",
  "video/webm",
];

const audioFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
): void => {
  const baseMime = file.mimetype.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!AUDIO_MIME_TYPES.includes(baseMime)) {
    return cb(
      new CustomError(400, "Invalid audio file type", ERROR_CODES.VALIDATION_ERROR, [
        { field: "audio", message: "Only MP3, M4A, AAC, OGG, WEBM, and WAV are allowed" },
      ]),
    );
  }
  cb(null, true);
};

const uploadAudio = multer({
  storage,
  limits: { fileSize: AUDIO_MAX_BYTES },
  fileFilter: audioFileFilter,
});

export const uploadAudioSingle =
  (fieldName = "audio") =>
  (req: Request, res: Response, next: NextFunction): void => {
    cleanupExpiredTempFiles();
    const singleUpload = uploadAudio.single(fieldName);
    singleUpload(req, res, (err: unknown) => {
      if (!err) return next();

      if (err instanceof MulterError && err.code === "LIMIT_FILE_SIZE") {
        return next(
          new CustomError(400, "Audio file too large. Maximum size is 50MB", ERROR_CODES.VALIDATION_ERROR, [
            { field: fieldName, message: "Maximum audio file size is 50MB" },
          ]),
        );
      }

      if (err instanceof CustomError) return next(err);
      const message = err instanceof Error ? err.message : "Audio upload failed";
      return next(new CustomError(400, message, ERROR_CODES.BAD_REQUEST));
    });
  };
