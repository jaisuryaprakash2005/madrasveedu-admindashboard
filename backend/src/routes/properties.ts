import { Router } from 'express';
import { z } from 'zod';
import { currentAdmin } from '../auth.js';
import { many, one, run } from '../db.js';
import { HttpError, idParam, validate } from '../http.js';
import { imageList, toProperty, type PropertyRow } from '../models.js';
import { deleteImages, saveUploadedImages, upload } from '../upload.js';
import { FURNISHING, LISTING_TYPES, POSTED_BY, PROPERTY_TYPES } from '../models.js';

/** Moderation queue: every property posted from the website or app lands here as "pending". */
export const propertiesRouter = Router();

type Row = PropertyRow & { owner_name: string | null; owner_email: string | null; owner_phone: string | null; reviewer_name: string | null };

const withOwner = (r: Row) => ({
  ...toProperty(r, { withContact: true }),
  owner: { id: r.user_id, name: r.owner_name, email: r.owner_email, phone: r.owner_phone },
  reviewedBy: r.reviewer_name,
});

const SELECT = `SELECT p.*, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone, a.name AS reviewer_name
  FROM properties p
  LEFT JOIN users u ON u.id = p.user_id
  LEFT JOIN users a ON a.id = p.reviewed_by`;

const listQuery = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'all']).default('pending'),
  source: z.enum(['website', 'app', 'admin']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

propertiesRouter.get('/', (req, res) => {
  const q = validate(listQuery, req.query);
  const where: string[] = ['1 = 1'];
  const params: (string | number)[] = [];
  if (q.status !== 'all') {
    where.push('p.status = ?');
    params.push(q.status);
  }
  if (q.source) {
    where.push('p.source = ?');
    params.push(q.source);
  }
  if (q.q) {
    where.push('(p.title LIKE ? OR p.locality LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR CAST(p.id AS TEXT) = ?)');
    params.push(`%${q.q}%`, `%${q.q}%`, `%${q.q}%`, `%${q.q}%`, q.q);
  }
  const whereSql = where.join(' AND ');
  // Oldest pending first so nothing waits too long; otherwise newest first.
  const order = q.status === 'pending' ? 'p.created_at ASC, p.id ASC' : 'p.updated_at DESC, p.id DESC';
  const total = one<{ n: number }>(
    `SELECT COUNT(*) AS n FROM properties p LEFT JOIN users u ON u.id = p.user_id WHERE ${whereSql}`,
    ...params,
  )!.n;
  const rows = many<Row>(`${SELECT} WHERE ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`, ...params, q.limit, (q.page - 1) * q.limit);
  res.json({ items: rows.map(withOwner), total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
});

const createBody = z.object({
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().max(4000).default(''),
  listingType: z.enum(LISTING_TYPES),
  propertyType: z.enum(PROPERTY_TYPES),
  bhk: z.coerce.number().int().min(1).max(20).nullable().optional(),
  bathrooms: z.coerce.number().int().min(1).max(20).nullable().optional(),
  areaSqft: z.coerce.number().int().positive(),
  price: z.coerce.number().int().positive(),
  locality: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(60).default('Chennai'),
  address: z.string().trim().max(300).default(''),
  furnishing: z.enum(FURNISHING).default('unfurnished'),
  amenities: z.array(z.string()).default([]),
  images: z.array(z.string()).default([]),
  contactName: z.string().trim().min(2).max(80),
  contactPhone: z.string().trim().min(8).max(20),
  postedBy: z.enum(POSTED_BY).default('admin' as never).catch('builder'),
  extraDetails: z.record(z.string(), z.unknown()).default({}),
});

propertiesRouter.post('/upload-images', upload.array('images', 20), async (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (files.length === 0) throw new HttpError(400, 'Please select at least one image');
  const urls = await saveUploadedImages(files, 'madrasveedu/properties');
  res.status(201).json({ urls });
});

propertiesRouter.post('/', (req, res) => {
  const admin = currentAdmin(req);
  const input = validate(createBody, req.body);
  const isSuper = admin.role === 'super_admin';
  const result = run(
    `INSERT INTO properties (user_id, title, description, listing_type, property_type, bhk, bathrooms, area_sqft,
       price, locality, city, address, furnishing, amenities, images, contact_name, contact_phone, posted_by,
       extra_details, status, reviewed_by, reviewed_at, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${isSuper ? "datetime('now')" : 'NULL'}, 'admin')`,
    admin.id,
    input.title,
    input.description,
    input.listingType,
    input.propertyType,
    input.bhk ?? null,
    input.bathrooms ?? null,
    input.areaSqft,
    input.price,
    input.locality,
    input.city,
    input.address,
    input.furnishing,
    JSON.stringify(input.amenities),
    JSON.stringify(input.images),
    input.contactName,
    input.contactPhone,
    input.postedBy,
    JSON.stringify(input.extraDetails),
    isSuper ? 'approved' : 'pending',
    isSuper ? admin.id : null,
  );
  res.status(201).json({
    property: withOwner(getRow(Number(result.lastInsertRowid))),
    message: isSuper ? 'Property published live.' : 'Property submitted. Only Super Admin can publish it live.',
  });
});

function getRow(id: number): Row {
  const row = one<Row>(`${SELECT} WHERE p.id = ?`, id);
  if (!row) throw new HttpError(404, 'Property not found');
  return row;
}

propertiesRouter.get('/:id', (req, res) => {
  const row = getRow(idParam(req.params.id));
  const enquiries = one<{ n: number }>('SELECT COUNT(*) AS n FROM enquiries WHERE property_id = ?', row.id)!.n;
  res.json({ property: { ...withOwner(row), enquiries } });
});

const updateBody = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(120),
  description: z.string().trim().max(4000).default(''),
  listingType: z.enum(LISTING_TYPES),
  propertyType: z.enum(PROPERTY_TYPES),
  bhk: z.coerce.number().int().min(1).max(20).nullable().optional(),
  bathrooms: z.coerce.number().int().min(1).max(20).nullable().optional(),
  areaSqft: z.coerce.number().int().positive(),
  price: z.coerce.number().int().positive(),
  locality: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(60).default('Chennai'),
  address: z.string().trim().max(300).default(''),
  furnishing: z.enum(FURNISHING).default('unfurnished'),
  postedBy: z.enum(POSTED_BY),
  contactName: z.string().trim().min(2).max(80),
  contactPhone: z.string().trim().min(8).max(20),
  amenities: z.array(z.string()).optional(),
});

propertiesRouter.patch('/:id', (req, res) => {
  const id = idParam(req.params.id);
  const existing = getRow(id);
  const input = validate(updateBody, req.body);
  const nextAmenities = input.amenities ? JSON.stringify(input.amenities) : existing.amenities;

  run(
    `UPDATE properties
        SET title = ?, description = ?, listing_type = ?, property_type = ?, bhk = ?, bathrooms = ?,
            area_sqft = ?, price = ?, locality = ?, city = ?, address = ?, furnishing = ?, posted_by = ?,
            contact_name = ?, contact_phone = ?, amenities = ?, updated_at = datetime('now')
      WHERE id = ?`,
    input.title,
    input.description,
    input.listingType,
    input.propertyType,
    input.bhk ?? null,
    input.bathrooms ?? null,
    input.areaSqft,
    input.price,
    input.locality,
    input.city,
    input.address,
    input.furnishing,
    input.postedBy,
    input.contactName,
    input.contactPhone,
    nextAmenities,
    id,
  );

  const enquiries = one<{ n: number }>('SELECT COUNT(*) AS n FROM enquiries WHERE property_id = ?', id)!.n;
  res.json({ property: { ...withOwner(getRow(id)), enquiries }, message: 'Property details updated' });
});

/** Approve → only Super Admin can publish a listing live on the website and app. */
propertiesRouter.patch('/:id/approve', (req, res) => {
  const admin = currentAdmin(req);
  if (admin.role !== 'super_admin') {
    throw new HttpError(403, 'Only Super Admin can publish a property live');
  }
  const id = idParam(req.params.id);
  const existing = getRow(id);
  run(
    `UPDATE properties SET status = 'approved', rejection_reason = NULL, reviewed_by = ?, reviewed_at = datetime('now'),
       updated_at = datetime('now') WHERE id = ?`,
    admin.id,
    id,
  );
  try {
    run(
      `INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, 'property_approved', ?, ?, ?)`,
      existing.user_id,
      'Property approved & live!',
      existing.title,
      `/property/${id}`,
    );
  } catch {
    // Non-critical
  }
  res.json({ property: withOwner(getRow(id)), message: 'Property approved and now live' });
});

const rejectInput = z.object({
  reason: z.string().trim().min(5, 'Please give the owner a reason (at least 5 characters)').max(500),
});

propertiesRouter.patch('/:id/reject', (req, res) => {
  const id = idParam(req.params.id);
  const { reason } = validate(rejectInput, req.body);
  const existing = getRow(id);
  run(
    `UPDATE properties SET status = 'rejected', rejection_reason = ?, is_featured = 0, reviewed_by = ?,
       reviewed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`,
    reason,
    currentAdmin(req).id,
    id,
  );
  try {
    run(
      `INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, 'property_rejected', ?, ?, ?)`,
      existing.user_id,
      'Property rejected',
      `${existing.title} — ${reason}`,
      '/my-listings',
    );
  } catch {
    // Non-critical
  }
  res.json({ property: withOwner(getRow(id)), message: 'Property rejected' });
});

propertiesRouter.patch('/:id/feature', (req, res) => {
  const id = idParam(req.params.id);
  const { isFeatured } = validate(z.object({ isFeatured: z.boolean() }), req.body);
  const row = getRow(id);
  if (isFeatured && row.status !== 'approved') throw new HttpError(400, 'Only live (approved) properties can be featured');
  run("UPDATE properties SET is_featured = ?, updated_at = datetime('now') WHERE id = ?", isFeatured ? 1 : 0, id);
  res.json({ property: withOwner(getRow(id)) });
});

/** Reset to pending — undo an approve or reject action */
propertiesRouter.patch('/:id/reset', (req, res) => {
  const id = idParam(req.params.id);
  getRow(id);
  run(
    `UPDATE properties SET status = 'pending', rejection_reason = NULL,
       reviewed_by = NULL, reviewed_at = NULL, updated_at = datetime('now') WHERE id = ?`,
    id,
  );
  res.json({ property: withOwner(getRow(id)), message: 'Property reset to pending' });
});

propertiesRouter.delete('/:id', (req, res) => {
  const row = getRow(idParam(req.params.id));
  run('DELETE FROM properties WHERE id = ?', row.id);
  deleteImages(imageList(row));
  res.json({ message: 'Property deleted' });
});
