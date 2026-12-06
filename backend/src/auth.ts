import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { one, run } from './db.js';
import type { UserRow } from './models.js';

export type AdminUser = Pick<UserRow, 'id' | 'name' | 'email' | 'phone' | 'role' | 'created_at'>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      admin?: AdminUser;
    }
  }
}

export function signAdminToken(userId: number): string {
  return jwt.sign({ scope: 'admin' }, config.jwtSecret, { subject: String(userId), expiresIn: '12h' });
}

/** Only active users with role "admin" or "super_admin" holding an admin-scoped token get through. */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(header.slice(7), config.jwtSecret) as jwt.JwtPayload;
      const user = one<UserRow>(
        'SELECT id, name, email, phone, role, status, created_at FROM users WHERE id = ?',
        Number(payload.sub),
      );
      if (
        payload.scope === 'admin' &&
        user &&
        (user.role === 'admin' || user.role === 'super_admin') &&
        user.status === 'active'
      ) {
        req.admin = { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, created_at: user.created_at };
        next();
        return;
      }
    } catch {
      // fall through to 401
    }
  }
  res.status(401).json({ message: 'Admin login required' });
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.admin?.role !== 'super_admin') {
    res.status(403).json({ message: 'Super Admin access required' });
    return;
  }
  next();
}

export function currentAdmin(req: Request): AdminUser {
  if (!req.admin) throw new Error('requireAdmin missing');
  return req.admin;
}

/** Creates the first super_admin account from config if it doesn't exist. */
export function ensureAdminAccount() {
  const existing = one<UserRow>('SELECT * FROM users WHERE email = ?', config.adminEmail);
  if (existing) {
    if (existing.role !== 'super_admin') run("UPDATE users SET role = 'super_admin' WHERE id = ?", existing.id);
    return;
  }
  run(
    "INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, '', ?, 'super_admin')",
    config.adminName,
    config.adminEmail,
    bcrypt.hashSync(config.adminPassword, 10),
  );
  console.log(`Created super_admin account ${config.adminEmail}`);
}
