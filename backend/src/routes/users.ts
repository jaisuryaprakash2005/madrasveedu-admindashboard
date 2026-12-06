import { Router } from 'express';
import { z } from 'zod';
import { currentAdmin } from '../auth.js';
import { many, one, run } from '../db.js';
import { HttpError, idParam, validate } from '../http.js';

export const usersRouter = Router();

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

usersRouter.get('/', (req, res) => {
  const q = validate(listQuery, req.query);
  const where = q.q ? '(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)' : '1 = 1';
  const params = q.q ? [`%${q.q}%`, `%${q.q}%`, `%${q.q}%`] : [];
  const total = one<{ n: number }>(`SELECT COUNT(*) AS n FROM users u WHERE ${where}`, ...params)!.n;
  const items = many<Record<string, unknown>>(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.created_at AS createdAt,
            COUNT(p.id) AS totalListings,
            SUM(CASE WHEN p.status = 'approved' THEN 1 ELSE 0 END) AS liveListings,
            SUM(CASE WHEN p.status = 'pending' THEN 1 ELSE 0 END) AS pendingListings
       FROM users u LEFT JOIN properties p ON p.user_id = u.id
      WHERE ${where}
      GROUP BY u.id ORDER BY u.created_at DESC, u.id DESC LIMIT ? OFFSET ?`,
    ...params,
    q.limit,
    (q.page - 1) * q.limit,
  );
  res.json({ items, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
});

usersRouter.patch('/:id/status', (req, res) => {
  const id = idParam(req.params.id);
  const { status } = validate(z.object({ status: z.enum(['active', 'blocked']) }), req.body);
  const user = one<{ id: number; role: string }>('SELECT id, role FROM users WHERE id = ?', id);
  if (!user) throw new HttpError(404, 'User not found');
  if (user.id === currentAdmin(req).id) throw new HttpError(400, "You can't block your own account");
  if (user.role === 'admin') throw new HttpError(400, "Admin accounts can't be blocked here");
  run('UPDATE users SET status = ? WHERE id = ?', status, id);
  res.json({ message: status === 'blocked' ? 'User blocked' : 'User unblocked' });
});
