import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { currentAdmin, requireAdmin, signAdminToken } from '../auth.js';
import { one } from '../db.js';
import { HttpError, validate } from '../http.js';
import { toPublicUser, type UserRow } from '../models.js';

export const authRouter = Router();

const loginInput = z.object({
  email: z.email('Enter a valid email').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

authRouter.post('/login', async (req, res) => {
  const input = validate(loginInput, req.body);
  const user = one<UserRow>('SELECT * FROM users WHERE email = ?', input.email);
  const ok = !!user && (await bcrypt.compare(input.password, user.password_hash));
  if (!user || !ok || (user.role !== 'admin' && user.role !== 'super_admin')) {
    throw new HttpError(401, 'Incorrect admin email or password');
  }
  if (user.status !== 'active') throw new HttpError(403, 'This admin account is blocked');
  res.json({ token: signAdminToken(user.id), user: toPublicUser(user) });
});

authRouter.get('/me', requireAdmin, (req, res) => {
  res.json({ user: toPublicUser(currentAdmin(req)) });
});
