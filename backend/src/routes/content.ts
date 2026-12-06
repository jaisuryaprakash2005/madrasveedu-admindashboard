import crypto from 'node:crypto';
import fs from 'node:fs';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../config.js';
import { many, one, run } from '../db.js';
import { HttpError, idParam, validate } from '../http.js';
import { saveUploadedImage } from '../upload.js';

export const contentRouter = Router();

fs.mkdirSync(config.uploadDir, { recursive: true });
const LOGO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
};
const uploadLogo = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    filename: (_req, file, cb) => cb(null, `builder-${Date.now()}-${crypto.randomUUID()}${LOGO_EXT[file.mimetype] ?? '.png'}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (LOGO_EXT[file.mimetype]) cb(null, true);
    else cb(new HttpError(400, 'Only JPG, PNG, WEBP or SVG logos are allowed'));
  },
});

function normalizeLogoUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes('google.') && parsed.pathname === '/imgres') {
      const imgurl = parsed.searchParams.get('imgurl');
      if (imgurl) return imgurl;
    }
  } catch {
    // Keep relative paths like /uploads/...
  }
  return trimmed;
}

// ---------- Builders ----------
const builderInput = z.object({
  name: z.string().trim().min(2, 'Builder name is required').max(100),
  logo: z.string().trim().max(500).default(''),
  operatingAreas: z.string().trim().max(200).default(''),
  totalProjects: z.coerce.number().int().min(0).default(0),
  ongoingProjects: z.coerce.number().int().min(0).default(0),
  link: z.string().trim().max(300).default(''),
});

function getLiveBuilderCounts(): Map<string, { total: number; ongoing: number }> {
  const counts = new Map<string, { total: number; ongoing: number }>();
  const rows = many<{ extra_details: string | null }>(
    `SELECT extra_details FROM properties WHERE status = 'approved'`,
  );
  for (const row of rows) {
    if (!row.extra_details) continue;
    try {
      const parsed = JSON.parse(row.extra_details) as Record<string, unknown>;
      const rawName = typeof parsed.builderName === 'string' ? parsed.builderName.trim() : '';
      if (!rawName) continue;
      const key = rawName.toLowerCase();
      const entry = counts.get(key) ?? { total: 0, ongoing: 0 };
      entry.total += 1;
      if (parsed.propertyStatus === 'Under Construction') {
        entry.ongoing += 1;
      }
      counts.set(key, entry);
    } catch {
      // Ignore malformed JSON in extra_details
    }
  }
  return counts;
}

contentRouter.get('/builders', (_req, res) => {
  const rows = many<{
    id: number;
    name: string;
    logo: string;
    operatingAreas: string;
    link: string;
    isActive: number;
    createdAt: string;
  }>(
    `SELECT id, name, logo, operating_areas AS operatingAreas,
            link, is_active AS isActive, created_at AS createdAt
       FROM builders ORDER BY id DESC`,
  );
  const counts = getLiveBuilderCounts();
  const items = rows.map((x) => {
    const match = counts.get(x.name.trim().toLowerCase()) ?? { total: 0, ongoing: 0 };
    return {
      ...x,
      totalProjects: match.total,
      ongoingProjects: match.ongoing,
      isActive: x.isActive === 1,
    };
  });
  res.json({ items });
});

contentRouter.post('/builders/upload-logo', uploadLogo.single('logo'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Logo image file is required');
  const url = await saveUploadedImage(req.file, 'madrasveedu/builders');
  res.status(201).json({ url });
});

contentRouter.post('/builders', (req, res) => {
  const input = validate(builderInput, req.body);
  const logo = normalizeLogoUrl(input.logo);
  const result = run(
    `INSERT INTO builders (name, logo, operating_areas, total_projects, ongoing_projects, link)
     VALUES (?, ?, ?, ?, ?, ?)`,
    input.name,
    logo,
    input.operatingAreas,
    input.totalProjects,
    input.ongoingProjects,
    input.link,
  );
  const item = one<Record<string, unknown>>(
    `SELECT id, name, logo, operating_areas AS operatingAreas, total_projects AS totalProjects,
            ongoing_projects AS ongoingProjects, link, is_active AS isActive, created_at AS createdAt
       FROM builders WHERE id = ?`,
    Number(result.lastInsertRowid),
  )!;
  res.status(201).json({ item: { ...item, isActive: item.isActive === 1 } });
});

contentRouter.patch('/builders/:id', (req, res) => {
  const id = idParam(req.params.id);
  const { logo } = validate(z.object({ logo: z.string().trim().max(500) }), req.body);
  if (!one('SELECT id FROM builders WHERE id = ?', id)) throw new HttpError(404, 'Builder not found');
  const cleanLogo = normalizeLogoUrl(logo);
  run('UPDATE builders SET logo = ? WHERE id = ?', cleanLogo, id);
  res.json({ logo: cleanLogo });
});

contentRouter.patch('/builders/:id/status', (req, res) => {
  const id = idParam(req.params.id);
  const { isActive } = validate(z.object({ isActive: z.boolean() }), req.body);
  if (!one('SELECT id FROM builders WHERE id = ?', id)) throw new HttpError(404, 'Builder not found');
  run('UPDATE builders SET is_active = ? WHERE id = ?', isActive ? 1 : 0, id);
  res.json({ isActive });
});

contentRouter.delete('/builders/:id', (req, res) => {
  const id = idParam(req.params.id);
  if (!one('SELECT id FROM builders WHERE id = ?', id)) throw new HttpError(404, 'Builder not found');
  run('DELETE FROM builders WHERE id = ?', id);
  res.json({ deleted: true });
});

// ---------- YouTube Links ----------
const youtubeInput = z.object({
  title: z.string().trim().min(3, 'Title is required').max(150),
  youtubeUrl: z.string().trim().min(10, 'YouTube URL is required').max(500),
  description: z.string().trim().max(1000).default(''),
  category: z.string().trim().max(60).default('Virtual Tours'),
});

contentRouter.get('/youtube-links', (_req, res) => {
  const items = many<Record<string, unknown>>(
    `SELECT id, title, youtube_url AS youtubeUrl, description, category, is_active AS isActive, created_at AS createdAt
       FROM youtube_links ORDER BY id DESC`,
  );
  res.json({ items: items.map((x) => ({ ...x, isActive: x.isActive === 1 })) });
});

contentRouter.post('/youtube-links', (req, res) => {
  const input = validate(youtubeInput, req.body);
  const result = run(
    `INSERT INTO youtube_links (title, youtube_url, description, category) VALUES (?, ?, ?, ?)`,
    input.title,
    input.youtubeUrl,
    input.description,
    input.category,
  );
  const item = one<Record<string, unknown>>(
    `SELECT id, title, youtube_url AS youtubeUrl, description, category, is_active AS isActive, created_at AS createdAt
       FROM youtube_links WHERE id = ?`,
    Number(result.lastInsertRowid),
  )!;
  res.status(201).json({ item: { ...item, isActive: item.isActive === 1 } });
});

contentRouter.patch('/youtube-links/:id/status', (req, res) => {
  const id = idParam(req.params.id);
  const { isActive } = validate(z.object({ isActive: z.boolean() }), req.body);
  if (!one('SELECT id FROM youtube_links WHERE id = ?', id)) throw new HttpError(404, 'YouTube link not found');
  run('UPDATE youtube_links SET is_active = ? WHERE id = ?', isActive ? 1 : 0, id);
  res.json({ isActive });
});

contentRouter.delete('/youtube-links/:id', (req, res) => {
  const id = idParam(req.params.id);
  if (!one('SELECT id FROM youtube_links WHERE id = ?', id)) throw new HttpError(404, 'YouTube link not found');
  run('DELETE FROM youtube_links WHERE id = ?', id);
  res.json({ deleted: true });
});

// ---------- Section Content (guide, blogs, careers, ads) ----------
const contentItemInput = z.object({
  id: z.string().trim().optional(),
  title: z.string().trim().min(2, 'Title is required').max(300),
  subtitle: z.string().trim().max(1000).default(''),
  imageUrl: z.string().trim().max(1000).default(''),
  link: z.string().trim().max(1000).default(''),
  isActive: z.boolean().default(true),
});

contentRouter.get('/content/:sectionKey', (req, res) => {
  const sectionKey = req.params.sectionKey;
  const items = many<Record<string, unknown>>(
    `SELECT id, section_key AS sectionKey, title, subtitle, image_url AS imageUrl, link, is_active AS isActive, sort_order AS sortOrder, created_at AS createdAt
       FROM site_content WHERE section_key = ? ORDER BY sort_order ASC, created_at DESC`,
    sectionKey,
  );
  res.json({ items: items.map((x) => ({ ...x, active: x.isActive === 1, isActive: x.isActive === 1 })) });
});

contentRouter.post('/content/:sectionKey', (req, res) => {
  const sectionKey = req.params.sectionKey;
  const input = validate(contentItemInput, req.body);
  const id = input.id || `${sectionKey}-${Date.now()}`;
  run(
    `INSERT OR REPLACE INTO site_content (id, section_key, title, subtitle, image_url, link, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    id,
    sectionKey,
    input.title,
    input.subtitle,
    input.imageUrl,
    input.link,
    input.isActive ? 1 : 0,
  );
  const item = one<Record<string, unknown>>(
    `SELECT id, section_key AS sectionKey, title, subtitle, image_url AS imageUrl, link, is_active AS isActive, created_at AS createdAt
       FROM site_content WHERE id = ?`,
    id,
  )!;
  res.status(201).json({ item: { ...item, active: item.isActive === 1, isActive: item.isActive === 1 } });
});

contentRouter.patch('/content/:sectionKey/:id/status', (req, res) => {
  const { id } = req.params;
  const { isActive } = validate(z.object({ isActive: z.boolean() }), req.body);
  run('UPDATE site_content SET is_active = ? WHERE id = ?', isActive ? 1 : 0, id);
  res.json({ isActive, active: isActive });
});

contentRouter.delete('/content/:sectionKey/:id', (req, res) => {
  const { id } = req.params;
  run('DELETE FROM site_content WHERE id = ?', id);
  res.json({ deleted: true });
});
