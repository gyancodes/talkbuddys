import { randomUUID } from "node:crypto";
import { extname } from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { config } from "../config/index.js";
import { logger } from "../lib/logger.js";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const AVATAR_PREFIX = "avatars";

let cachedClient: S3Client | null = null;

function getClient(): S3Client {
  if (cachedClient) return cachedClient;

  const { accountId, accessKeyId, secretAccessKey } = config.r2;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY in your .env.",
    );
  }

  cachedClient = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
  return cachedClient;
}

function extensionFor(mimetype: string): string {
  switch (mimetype) {
    case "image/jpeg":
      return ".jpg";
    case "image/png":
      return ".png";
    case "image/webp":
      return ".webp";
    case "image/gif":
      return ".gif";
    default:
      return extname("");
  }
}

export interface UploadedFile {
  url: string;
  path: string;
  size: number;
  mimetype: string;
}

export class UploadService {
  /**
   * Uploads a user avatar to Cloudflare R2 and returns a public URL.
   * Files are stored under `avatars/{userId}/{uuid}.{ext}`. The bucket must
   * have public access enabled (or a custom domain connected) and its public
   * base URL must be set as R2_PUBLIC_URL.
   */
  static async uploadAvatar(
    userId: string,
    file: Express.Multer.File,
  ): Promise<UploadedFile> {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new Error("Only JPEG, PNG, WEBP, or GIF images are allowed.");
    }

    const { bucket, publicUrl } = config.r2;
    if (!bucket) {
      throw new Error(
        "R2_BUCKET is not configured. Set it in your .env to the name of your R2 bucket.",
      );
    }
    if (!publicUrl) {
      throw new Error(
        "R2_PUBLIC_URL is not configured. Enable public access on the bucket and set the public base URL (e.g. https://pub-xxx.r2.dev or https://cdn.yourdomain.com).",
      );
    }

    const ext = extensionFor(file.mimetype) || extname(file.originalname);
    const objectPath = `${AVATAR_PREFIX}/${userId}/${randomUUID()}${ext}`;

    try {
      await getClient().send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: objectPath,
          Body: file.buffer,
          ContentType: file.mimetype,
          Metadata: {
            ownerUserId: userId,
            kind: "avatar",
          },
        }),
      );
    } catch (error) {
      logger.error({ error, objectPath }, "Failed to upload avatar to R2");
      throw new Error("Failed to upload image to storage.");
    }

    return {
      url: `${publicUrl}/${objectPath}`,
      path: objectPath,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  /**
   * Uploads a voice sample to Cloudflare R2 and returns a public URL.
   * Files are stored under `voice_samples/{userId}/{uuid}.{ext}`.
   */
  static async uploadVoiceSample(
    userId: string,
    file: Express.Multer.File,
  ): Promise<UploadedFile> {
    if (!file.mimetype.startsWith("audio/")) {
      throw new Error("Only audio files are allowed.");
    }

    const { bucket, publicUrl } = config.r2;
    if (!bucket) {
      throw new Error("R2_BUCKET is not configured.");
    }
    if (!publicUrl) {
      throw new Error("R2_PUBLIC_URL is not configured.");
    }

    let ext = extname(file.originalname);
    if (!ext) {
      if (file.mimetype === "audio/webm") ext = ".webm";
      else if (file.mimetype === "audio/mp4") ext = ".mp4";
      else if (file.mimetype === "audio/mpeg") ext = ".mp3";
      else if (file.mimetype === "audio/wav") ext = ".wav";
      else if (file.mimetype === "audio/ogg") ext = ".ogg";
      else ext = ".webm"; // Default fallback for MediaRecorder
    }

    const objectPath = `voice_samples/${userId}/${randomUUID()}${ext}`;

    try {
      await getClient().send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: objectPath,
          Body: file.buffer,
          ContentType: file.mimetype,
          Metadata: {
            ownerUserId: userId,
            kind: "voice_sample",
          },
        }),
      );
    } catch (error) {
      logger.error({ error, objectPath }, "Failed to upload voice sample to R2");
      throw new Error("Failed to upload audio to storage.");
    }

    return {
      url: `${publicUrl}/${objectPath}`,
      path: objectPath,
      size: file.size,
      mimetype: file.mimetype,
    };
  }
}
