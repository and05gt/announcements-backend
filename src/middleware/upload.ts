import fs from "node:fs/promises";
import os from "node:os";
import { v2 as cloudinary } from "cloudinary";
import multer from "multer";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const UPLOAD_DIR = process.env.VERCEL ? os.tmpdir() : "uploads/";

export const uploadToCloudinary = async (filePath: string): Promise<string> => {
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: "announcements",
    });
    return result.secure_url;
  } finally {
    await fs.unlink(filePath).catch(() => {});
  }
};

export const deleteFromCloudinary = async (
  imageUrl: string | null | undefined,
): Promise<void> => {
  if (!imageUrl) return;

  const match = imageUrl.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
  const publicId = match?.[1];

  if (!publicId) return;

  await cloudinary.uploader.destroy(publicId).catch(() => {});
};

export const upload = multer({
  dest: UPLOAD_DIR,
});
