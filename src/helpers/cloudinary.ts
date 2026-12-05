import fs from "fs";
import { v2 as cloudinary } from "cloudinary";
import config from "../config";
import CustomError from "./CustomError";
import { ERROR_CODES } from "../config/constants";

if (
  config.cloudinary.cloudName &&
  config.cloudinary.apiKey &&
  config.cloudinary.apiSecret
) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
  });
}

export interface CloudinaryUploadResult {
  public_id: string;
  secure_url: string;
}

const removeLocalTempFile = (filePath?: string): void => {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup errors
    }
  }
};

export const uploadAvatarCloudinary = async (
  filePath: string,
): Promise<CloudinaryUploadResult> => {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    removeLocalTempFile(filePath);
    throw new CustomError(
      500,
      "Cloudinary is not configured on the server",
      ERROR_CODES.INTERNAL_ERROR,
    );
  }

  try {
    const res = await cloudinary.uploader.upload(filePath, {
      resource_type: "image",
      folder: config.cloudinary.avatarFolder,
      transformation: [
        { width: 400, height: 400, crop: "fill", gravity: "face" },
        { quality: "auto:good", fetch_format: "auto" },
      ],
    });

    removeLocalTempFile(filePath);

    return {
      public_id: res.public_id,
      secure_url: res.secure_url,
    };
  } catch (error: unknown) {
    removeLocalTempFile(filePath);
    const message = error instanceof Error ? error.message : "Unknown upload error";
    throw new CustomError(500, `Failed to upload image: ${message}`, ERROR_CODES.INTERNAL_ERROR);
  }
};

// Upload a community post image (kept at its aspect ratio, max 1600px wide)
export const uploadPostImageCloudinary = async (
  filePath: string,
): Promise<CloudinaryUploadResult> => {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    removeLocalTempFile(filePath);
    throw new CustomError(
      500,
      "Cloudinary is not configured on the server",
      ERROR_CODES.INTERNAL_ERROR,
    );
  }

  try {
    const res = await cloudinary.uploader.upload(filePath, {
      resource_type: "image",
      folder: config.cloudinary.communityFolder,
      transformation: [
        { width: 1600, crop: "limit" },
        { quality: "auto:good", fetch_format: "auto" },
      ],
    });
    removeLocalTempFile(filePath);
    return { public_id: res.public_id, secure_url: res.secure_url };
  } catch (error: unknown) {
    removeLocalTempFile(filePath);
    const message = error instanceof Error ? error.message : "Unknown upload error";
    throw new CustomError(500, `Failed to upload image: ${message}`, ERROR_CODES.INTERNAL_ERROR);
  }
};

export interface CloudinaryAudioUploadResult {
  public_id: string;
  secure_url: string;
  durationSeconds?: number;
  bytes?: number;
}

export const uploadAudioCloudinary = async (
  filePath: string,
): Promise<CloudinaryAudioUploadResult> => {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    removeLocalTempFile(filePath);
    throw new CustomError(
      500,
      "Cloudinary is not configured on the server",
      ERROR_CODES.INTERNAL_ERROR,
    );
  }

  try {
    const res = await cloudinary.uploader.upload(filePath, {
      resource_type: "video",
      folder: "ibadah/audio-quran",
      audio_codec: "mp3",
      bit_rate: "96k",
    });
    removeLocalTempFile(filePath);
    return {
      public_id: res.public_id,
      secure_url: res.secure_url,
      ...(typeof res.duration === "number" ? { durationSeconds: Math.round(res.duration) } : {}),
      ...(typeof res.bytes === "number" ? { bytes: res.bytes } : {}),
    };
  } catch (error: unknown) {
    removeLocalTempFile(filePath);
    const message = error instanceof Error ? error.message : "Unknown upload error";
    throw new CustomError(500, `Failed to upload audio: ${message}`, ERROR_CODES.INTERNAL_ERROR);
  }
};

export const deleteCloudinary = async (
  publicId: string,
  resourceType: "image" | "video" = "image",
): Promise<void> => {
  if (!publicId || !config.cloudinary.cloudName) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (error) {
    console.error("Failed to delete Cloudinary asset:", publicId, error);
  }
};

export const extractCloudinaryPublicId = (url?: string): string | null => {
  if (!url || !url.includes("res.cloudinary.com")) return null;
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+(?:\?.*)?$/);
  return match?.[1] ?? null;
};

export const deleteCloudinaryByUrl = async (
  url?: string,
  resourceType: "image" | "video" = "image",
): Promise<void> => {
  const publicId = extractCloudinaryPublicId(url);
  if (publicId) {
    await deleteCloudinary(publicId, resourceType);
  }
};
