import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { config } from './config.js';
import { HttpError } from './http.js';

const hasCloudinary = Boolean(process.env.CLOUDINARY_URL?.trim());
if (hasCloudinary) {
  cloudinary.config({ secure: true });
}

const EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
  'image/heif': '.heif',
};

fs.mkdirSync(config.uploadDir, { recursive: true });

export const upload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomUUID()}${EXT[file.mimetype] ?? '.jpg'}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, cb) => {
    if (EXT[file.mimetype]) cb(null, true);
    else cb(new HttpError(400, 'Only JPG, PNG, WEBP or HEIC images are allowed'));
  },
});

/** Public path stored in the DB for a locally uploaded file. */
export const publicPath = (file: Express.Multer.File) => `/uploads/${file.filename}`;

/** Uploads a multer file to Cloudinary when configured, falling back to local /uploads/. */
export async function saveUploadedImage(file: Express.Multer.File, folder = 'madrasveedu/builders'): Promise<string> {
  if (!hasCloudinary) return publicPath(file);
  try {
    const result = await cloudinary.uploader.upload(file.path, {
      folder,
      resource_type: 'image',
    });
    fs.rm(file.path, { force: true }, () => {});
    return result.secure_url;
  } catch (err) {
    console.error('Cloudinary upload failed, falling back to local storage:', (err as Error).message);
    return publicPath(file);
  }
}

export async function saveUploadedImages(files: Express.Multer.File[], folder = 'madrasveedu/properties'): Promise<string[]> {
  return Promise.all(files.map((file) => saveUploadedImage(file, folder)));
}

function extractCloudinaryPublicId(url: string): string | null {
  if (!url.includes('res.cloudinary.com/')) return null;
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+(?:\?.*)?$/);
  return match ? match[1] : null;
}

/** Removes stored images from local uploads folder or Cloudinary. */
export function deleteImages(paths: string[]) {
  for (const p of paths) {
    if (p.startsWith('/uploads/')) {
      const file = path.join(config.uploadDir, path.basename(p));
      fs.rm(file, { force: true }, () => {});
    } else if (hasCloudinary) {
      const publicId = extractCloudinaryPublicId(p);
      if (publicId) {
        void cloudinary.uploader.destroy(publicId).catch(() => {});
      }
    }
  }
}
