import { Router } from 'express';
import { z } from 'zod';
import { many, one } from '../db.js';
import { validate } from '../http.js';
import { toProperty, type PropertyRow } from '../models.js';

export const dashboardRouter = Router();

const count = (sql: string) => one<{ n: number }>(sql)!.n;

/** Title shown for leads that are not about a specific property (Contact Us, community callbacks). */
const LEAD_TITLE_SQL = `CASE COALESCE(e.source, '') WHEN 'contact' THEN 'Contact Us enquiry' WHEN 'career' THEN 'Job application' ELSE 'Community profile callback' END`;

dashboardRouter.get('/stats', (_req, res) => {
  const byStatus = { pending: 0, approved: 0, rejected: 0 };
  for (const r of many<{ status: keyof typeof byStatus; n: number }>('SELECT status, COUNT(*) AS n FROM properties GROUP BY status')) {
    byStatus[r.status] = r.n;
  }
  const communityCounts = { pending: 0, approved: 0, rejected: 0 };
  for (const r of many<{ status: keyof typeof communityCounts; n: number }>('SELECT status, COUNT(*) AS n FROM community_posts GROUP BY status')) {
    if (r.status in communityCounts) communityCounts[r.status] = r.n;
  }
  const bySource = { website: 0, app: 0, admin: 0 };
  for (const r of many<{ source: keyof typeof bySource; n: number }>('SELECT source, COUNT(*) AS n FROM properties GROUP BY source')) {
    bySource[r.source] = r.n;
  }
  // Submissions over the last 7 days (including today), zero-filled.
  const daily = many<{ day: string; n: number }>(
    `SELECT date(created_at) AS day, COUNT(*) AS n FROM properties
      WHERE created_at >= date('now', '-6 days') GROUP BY day`,
  );
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (6 - i));
    const day = d.toISOString().slice(0, 10);
    return { day, count: daily.find((x) => x.day === day)?.n ?? 0 };
  });
  const oldestPending = many<PropertyRow>("SELECT * FROM properties WHERE status = 'pending' ORDER BY created_at ASC LIMIT 5");
  const byType = many<{ propertyType: string; count: number }>(
    'SELECT property_type AS propertyType, COUNT(*) AS count FROM properties GROUP BY property_type ORDER BY count DESC',
  );
  const byLocality = many<{ locality: string; count: number }>(
    'SELECT locality, COUNT(*) AS count FROM properties GROUP BY locality ORDER BY count DESC LIMIT 8',
  );
  const recentUsers = many<{ id: number; name: string; email: string; phone: string; status: string; createdAt: string }>(
    "SELECT id, name, email, phone, status, created_at AS createdAt FROM users WHERE role = 'user' ORDER BY created_at DESC LIMIT 5",
  );
  const recentProperties = many<PropertyRow>('SELECT * FROM properties ORDER BY created_at DESC LIMIT 5');
  const recentEnquiries = many<{ id: number; name: string; phone: string; propertyId: number; propertyTitle: string; createdAt: string }>(
    `SELECT e.id, e.name, e.phone, e.property_id AS propertyId,
            COALESCE(p.title, ${LEAD_TITLE_SQL}) AS propertyTitle, e.created_at AS createdAt
       FROM enquiries e LEFT JOIN properties p ON p.id = e.property_id
      ORDER BY e.created_at DESC LIMIT 5`,
  );

  res.json({
    properties: { ...byStatus, total: byStatus.pending + byStatus.approved + byStatus.rejected },
    community: { ...communityCounts, total: communityCounts.pending + communityCounts.approved + communityCounts.rejected },
    bySource,
    byType,
    byLocality,
    users: count("SELECT COUNT(*) AS n FROM users WHERE role = 'user'"),
    blockedUsers: count("SELECT COUNT(*) AS n FROM users WHERE status = 'blocked'"),
    enquiries: count('SELECT COUNT(*) AS n FROM enquiries'),
    featured: count("SELECT COUNT(*) AS n FROM properties WHERE is_featured = 1 AND status = 'approved'"),
    last7Days,
    oldestPending: oldestPending.map((r) => toProperty(r)),
    recentProperties: recentProperties.map((r) => toProperty(r)),
    recentUsers,
    recentEnquiries,
  });
});

const enquiryQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(25),
  source: z.enum(['all', 'property', 'contact', 'career', 'community']).default('all'),
  q: z.string().trim().max(100).optional(),
});

dashboardRouter.get('/enquiries', (req, res) => {
  const q = validate(enquiryQuery, req.query);
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (q.source !== 'all') {
    where.push("COALESCE(e.source, 'property') = ?");
    params.push(q.source);
  }
  if (q.q) {
    where.push('(e.name LIKE ? OR e.phone LIKE ? OR e.email LIKE ? OR e.message LIKE ? OR p.title LIKE ?)');
    const like = `%${q.q}%`;
    params.push(like, like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = one<{ n: number }>(
    `SELECT COUNT(*) AS n FROM enquiries e LEFT JOIN properties p ON p.id = e.property_id ${whereSql}`,
    ...params,
  )!.n;
  const counts = { all: 0, property: 0, contact: 0, career: 0, community: 0 };
  for (const r of many<{ source: string; n: number }>(
    "SELECT COALESCE(source, 'property') AS source, COUNT(*) AS n FROM enquiries GROUP BY 1",
  )) {
    if (r.source in counts) counts[r.source as keyof typeof counts] = r.n;
    counts.all += r.n;
  }
  const items = many<Record<string, unknown>>(
    `SELECT e.id, e.name, e.email, e.phone, e.message, e.created_at AS createdAt,
            COALESCE(e.source, 'property') AS source,
            p.id AS propertyId, COALESCE(p.title, ${LEAD_TITLE_SQL}) AS propertyTitle,
            COALESCE(p.locality, '') AS propertyLocality,
            o.name AS ownerName, o.phone AS ownerPhone
       FROM enquiries e
       LEFT JOIN properties p ON p.id = e.property_id
       LEFT JOIN users o ON o.id = COALESCE(p.user_id, e.target_user_id)
       ${whereSql}
      ORDER BY e.created_at DESC, e.id DESC LIMIT ? OFFSET ?`,
    ...params,
    q.limit,
    (q.page - 1) * q.limit,
  );
  res.json({ items, total, counts, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
});
