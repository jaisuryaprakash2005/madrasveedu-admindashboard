import path from 'node:path';
import { fileURLToPath } from 'node:url';

// src/ (or dist/) -> backend -> MV-Admin -> MadrasVeedu
const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..', '..', '..');

export const config = {
  port: Number(process.env.PORT ?? 5001),
  /** Separate secret from the public website/app, so user tokens never work here. */
  jwtSecret: process.env.ADMIN_JWT_SECRET ?? 'mv-admin-dev-secret-change-me',
  dbPath: path.resolve(process.env.DB_PATH ?? path.join(projectRoot, 'data', 'madrasveedu.db')),
  uploadDir: path.resolve(process.env.UPLOAD_DIR ?? path.join(projectRoot, 'data', 'uploads')),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5174').split(',').map((s) => s.trim()),
  mongoUri: process.env.MONGODB_URI ?? '',
  /** First admin account, created on startup if it doesn't exist yet. */
  adminName: process.env.ADMIN_NAME ?? 'MadrasVeedu Admin',
  adminEmail: (process.env.ADMIN_EMAIL ?? 'admin@madrasveedu.com').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? 'Admin@123',
};
