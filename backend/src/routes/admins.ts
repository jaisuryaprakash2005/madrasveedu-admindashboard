import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { currentAdmin } from '../auth.js';
import { many, one, run } from '../db.js';
import { HttpError, idParam, validate } from '../http.js';

export const adminsRouter = Router();

adminsRouter.get('/', (_req, res) => {
  const items = many<Record<string, unknown>>(
    `SELECT id, name, email, phone, role, status, created_at AS createdAt
       FROM users
      WHERE role IN ('admin', 'super_admin')
      ORDER BY (role = 'super_admin') DESC, created_at DESC`,
  );
  res.json({ items });
});

const createAdminInput = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  email: z.email('Enter a valid email').trim().toLowerCase(),
  phone: z.string().trim().max(20).default(''),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  role: z.enum(['admin', 'super_admin']).default('admin'),
});

adminsRouter.post('/', async (req, res) => {
  const input = validate(createAdminInput, req.body);
  if (one('SELECT id FROM users WHERE email = ?', input.email)) {
    throw new HttpError(409, 'An account with this email already exists');
  }
  const hash = await bcrypt.hash(input.password, 10);
  const result = run(
    'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
    input.name,
    input.email,
    input.phone,
    hash,
    input.role,
  );
  const item = one<Record<string, unknown>>(
    'SELECT id, name, email, phone, role, status, created_at AS createdAt FROM users WHERE id = ?',
    Number(result.lastInsertRowid),
  );
  res.status(201).json({ item });
});

adminsRouter.patch('/:id/role', (req, res) => {
  const id = idParam(req.params.id);
  const { role } = validate(z.object({ role: z.enum(['admin', 'super_admin']) }), req.body);
  if (id === currentAdmin(req).id) throw new HttpError(400, 'You cannot change your own role');
  const existing = one<{ id: number; role: string }>("SELECT id, role FROM users WHERE id = ? AND role IN ('admin', 'super_admin')", id);
  if (!existing) throw new HttpError(404, 'Admin not found');
  run('UPDATE users SET role = ? WHERE id = ?', role, id);
  res.json({ role });
});

adminsRouter.patch('/:id/status', (req, res) => {
  const id = idParam(req.params.id);
  const { status } = validate(z.object({ status: z.enum(['active', 'blocked']) }), req.body);
  if (id === currentAdmin(req).id) throw new HttpError(400, 'You cannot block your own account');
  const existing = one<{ id: number }>("SELECT id FROM users WHERE id = ? AND role IN ('admin', 'super_admin')", id);
  if (!existing) throw new HttpError(404, 'Admin not found');
  run('UPDATE users SET status = ? WHERE id = ?', status, id);
  res.json({ status });
});

adminsRouter.delete('/:id', (req, res) => {
  const id = idParam(req.params.id);
  if (id === currentAdmin(req).id) throw new HttpError(400, 'You cannot delete your own account');
  const existing = one<{ id: number }>("SELECT id FROM users WHERE id = ? AND role IN ('admin', 'super_admin')", id);
  if (!existing) throw new HttpError(404, 'Admin not found');
  run('DELETE FROM users WHERE id = ?', id);
  res.json({ deleted: true });
});
