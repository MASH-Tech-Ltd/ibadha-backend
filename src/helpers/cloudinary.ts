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

export const deleteCloudinary = async (publicId: string): Promise<void> => {
  if (!publicId || !config.cloudinary.cloudName) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (error) {
    console.error("Failed to delete Cloudinary asset:", publicId, error);
  }
};
