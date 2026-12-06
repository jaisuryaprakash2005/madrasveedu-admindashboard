import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Small, dependency-free security helpers shared by the routes of this backend.
 * (The same file exists in MV-Admin/backend and MV-App/backend.)
 */

/** Basic hardening headers. The API only serves JSON and uploaded images. */
export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Fixed-window, in-memory rate limiter keyed by client IP (+ route).
 * Good enough for a single-server deployment; use a shared store (Redis) if you scale out.
 */
export function rateLimit(opts: { windowMs: number; max: number; message?: string }): RequestHandler {
  const buckets = new Map<string, Bucket>();
  const message = opts.message ?? 'Too many requests. Please wait a moment and try again.';

  // Periodically drop expired buckets so the map can't grow without bound.
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key);
  }, Math.max(opts.windowMs, 60_000));
  sweep.unref();

  return (req, res, next) => {
    const key = `${req.ip ?? 'unknown'}|${req.baseUrl}${req.path}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    res.setHeader('RateLimit-Limit', String(opts.max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, opts.max - bucket.count)));
    if (bucket.count > opts.max) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      res.status(429).json({ message });
      return;
    }
    next();
  };
}

/** Limits for credential and OTP endpoints (per IP, per endpoint). */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many attempts. Please wait a few minutes and try again.',
});

/** Limits for public forms that write to the database (enquiries, contact). */
export const formLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: 'You have sent several messages already. Please try again in a few minutes.',
});
