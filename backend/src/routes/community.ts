import { Router } from 'express';
import { z } from 'zod';
import { currentAdmin } from '../auth.js';
import { many, one, run } from '../db.js';
import { HttpError, idParam, validate } from '../http.js';

export const adminCommunityRouter = Router();

/* ── types ─────────────────────────────────────────────── */
interface CommunityPostRow {
  id: number;
  user_id: number;
  title: string;
  description: string;
  image_url: string;
  property_id: number | null;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

interface CommunityPostFull extends CommunityPostRow {
  author_name: string | null;
  author_email: string | null;
  property_title: string | null;
  property_locality: string | null;
  property_city: string | null;
  comment_count: number;
}

function toPost(r: CommunityPostFull) {
  return {
    id: r.id,
    userId: r.user_id,
    authorName: r.author_name ?? 'User',
    authorEmail: r.author_email ?? '',
    title: r.title,
    description: r.description,
    imageUrl: r.image_url,
    propertyId: r.property_id,
    propertyTitle: r.property_title,
    propertyLocality: r.property_locality,
    propertyCity: r.property_city,
    commentCount: Number(r.comment_count ?? 0),
    status: r.status,
    rejectionReason: r.rejection_reason,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const SELECT = `
  SELECT cp.*, u.name AS author_name, u.email AS author_email,
         p.title AS property_title, p.locality AS property_locality, p.city AS property_city,
         (SELECT COUNT(*) FROM community_post_enquiries cpe WHERE cpe.post_id = cp.id) AS comment_count
    FROM community_posts cp
    LEFT JOIN users u ON u.id = cp.user_id
    LEFT JOIN properties p ON p.id = cp.property_id`;

/* ── GET /api/admin/community — list all posts ──────────── */
const listQuery = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'all']).default('pending'),
  q:      z.string().trim().max(100).optional(),
  page:   z.coerce.number().int().min(1).default(1),
  limit:  z.coerce.number().int().min(1).max(100).default(20),
});

adminCommunityRouter.get('/', (req, res) => {
  const q = validate(listQuery, req.query);
  const where: string[] = ['1=1'];
  const params: (string | number)[] = [];

  if (q.status !== 'all') {
    where.push('cp.status = ?');
    params.push(q.status);
  }
  if (q.q) {
    where.push('(cp.title LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
    params.push(`%${q.q}%`, `%${q.q}%`, `%${q.q}%`);
  }

  const whereSql = where.join(' AND ');
  const order = q.status === 'pending' ? 'cp.created_at ASC' : 'cp.created_at DESC, cp.id DESC';

  const total = one<{ n: number }>(
    `SELECT COUNT(*) AS n FROM community_posts cp LEFT JOIN users u ON u.id = cp.user_id WHERE ${whereSql}`,
    ...params,
  )!.n;

  const rows = many<CommunityPostFull>(
    `${SELECT} WHERE ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`,
    ...params,
    q.limit,
    (q.page - 1) * q.limit,
  );

  res.json({ items: rows.map(toPost), total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
});

/* ── Enquiry Comments (List / Delete / Report ID) ──────── */
interface AdminEnquiryCommentRow {
  id: number;
  post_id: number;
  user_id: number;
  parent_id: number | null;
  message: string;
  created_at: string;
  author_name: string | null;
  author_username: string | null;
  author_email: string | null;
  author_status: string | null;
  post_title: string | null;
  post_image_url: string | null;
}

const enquiryListQuery = z.object({
  postId: z.coerce.number().int().positive().optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

adminCommunityRouter.get('/enquiries', (req, res) => {
  const q = validate(enquiryListQuery, req.query);
  const where: string[] = ['1=1'];
  const params: (string | number)[] = [];

  if (q.postId) {
    where.push('cpe.post_id = ?');
    params.push(q.postId);
  }
  if (q.q) {
    where.push('(cpe.message LIKE ? OR u.name LIKE ? OR u.username LIKE ? OR u.email LIKE ? OR cp.title LIKE ? OR CAST(cpe.user_id AS TEXT) = ?)');
    params.push(`%${q.q}%`, `%${q.q}%`, `%${q.q}%`, `%${q.q}%`, `%${q.q}%`, q.q);
  }

  const whereSql = where.join(' AND ');
  const total = one<{ n: number }>(
    `SELECT COUNT(*) AS n
       FROM community_post_enquiries cpe
       LEFT JOIN users u ON u.id = cpe.user_id
       LEFT JOIN community_posts cp ON cp.id = cpe.post_id
      WHERE ${whereSql}`,
    ...params,
  )!.n;

  const rows = many<AdminEnquiryCommentRow>(
    `SELECT cpe.*, u.name AS author_name, u.username AS author_username, u.email AS author_email,
            u.status AS author_status, cp.title AS post_title, cp.image_url AS post_image_url
       FROM community_post_enquiries cpe
       LEFT JOIN users u ON u.id = cpe.user_id
       LEFT JOIN community_posts cp ON cp.id = cpe.post_id
      WHERE ${whereSql}
      ORDER BY cpe.created_at DESC, cpe.id DESC
      LIMIT ? OFFSET ?`,
    ...params,
    q.limit,
    (q.page - 1) * q.limit,
  );

  res.json({
    items: rows.map((r) => ({
      id: r.id,
      postId: r.post_id,
      postTitle: r.post_title ?? `Post #${r.post_id}`,
      postImageUrl: r.post_image_url ?? '',
      userId: r.user_id,
      parentId: r.parent_id ?? null,
      authorName: r.author_name ?? 'User',
      authorUsername: r.author_username ?? '',
      authorEmail: r.author_email ?? '',
      authorStatus: r.author_status ?? 'active',
      message: r.message,
      createdAt: r.created_at,
    })),
    total,
    page: q.page,
    pages: Math.max(1, Math.ceil(total / q.limit)),
  });
});

adminCommunityRouter.delete('/enquiries/:enquiryId', (req, res) => {
  const enquiryId = idParam(req.params.enquiryId);
  const existing = one<{ id: number }>('SELECT id FROM community_post_enquiries WHERE id = ?', enquiryId);
  if (!existing) throw new HttpError(404, 'Comment not found');
  run('DELETE FROM community_post_enquiries WHERE id = ? OR parent_id = ?', enquiryId, enquiryId);
  res.json({ message: 'Comment deleted' });
});

adminCommunityRouter.patch('/enquiries/:enquiryId/report', (req, res) => {
  const enquiryId = idParam(req.params.enquiryId);
  const schema = z.object({
    reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(500),
    deleteComment: z.boolean().default(true),
    blockUser: z.boolean().default(false),
  });
  const { reason, deleteComment, blockUser } = validate(schema, req.body);

  const existing = one<{ id: number; user_id: number; message: string; author_role: string | null }>(
    `SELECT cpe.id, cpe.user_id, cpe.message, u.role AS author_role
       FROM community_post_enquiries cpe
       LEFT JOIN users u ON u.id = cpe.user_id
      WHERE cpe.id = ?`,
    enquiryId,
  );
  if (!existing) throw new HttpError(404, 'Comment not found');

  let blocked = false;
  if (blockUser) {
    const admin = currentAdmin(req);
    if (existing.user_id === admin.id) {
      throw new HttpError(400, "You can't block your own account");
    }
    if (existing.author_role === 'admin' || existing.author_role === 'super_admin') {
      throw new HttpError(400, "Admin accounts can't be blocked here");
    }
    run("UPDATE users SET status = 'blocked' WHERE id = ?", existing.user_id);
    blocked = true;
  }

  if (deleteComment) {
    run('DELETE FROM community_post_enquiries WHERE id = ? OR parent_id = ?', enquiryId, enquiryId);
  }

  try {
    run(
      `INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, 'comment_reported', ?, ?, ?)`,
      existing.user_id,
      deleteComment ? 'Enquiry comment removed by Admin' : 'Enquiry comment reported by Admin',
      `"${existing.message.slice(0, 80)}" — ${reason}`,
      '/community',
    );
  } catch {
    // Non-critical
  }

  const parts = ['Comment reported'];
  if (deleteComment) parts.push('deleted');
  if (blocked) parts.push(`User ID #${existing.user_id} blocked`);
  res.json({ message: parts.join(' & ') });
});

adminCommunityRouter.post('/:id/enquiries', (req, res) => {
  const postId = idParam(req.params.id);
  const admin = currentAdmin(req);
  const schema = z.object({
    message: z.string().trim().min(1, 'Please enter a comment or reply').max(1000),
    parentId: z.coerce.number().int().positive().optional(),
  });
  const input = validate(schema, req.body);

  const post = one<{ id: number; user_id: number; title: string; image_url: string }>(
    'SELECT id, user_id, title, image_url FROM community_posts WHERE id = ?',
    postId,
  );
  if (!post) throw new HttpError(404, 'Community post not found');

  let parentComment: { id: number; user_id: number } | undefined;
  if (input.parentId) {
    parentComment = one<{ id: number; user_id: number }>(
      'SELECT id, user_id FROM community_post_enquiries WHERE id = ? AND post_id = ?',
      input.parentId,
      postId,
    );
    if (!parentComment) throw new HttpError(404, 'Parent comment not found');
  }

  const result = run(
    'INSERT INTO community_post_enquiries (post_id, user_id, parent_id, message) VALUES (?, ?, ?, ?)',
    postId,
    admin.id,
    input.parentId ?? null,
    input.message,
  );

  try {
    const targetUserId = parentComment ? parentComment.user_id : post.user_id;
    if (targetUserId !== admin.id) {
      run(
        `INSERT INTO notifications (user_id, actor_user_id, type, title, message, image_url, link)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        targetUserId,
        admin.id,
        parentComment ? 'reply' : 'comment',
        parentComment ? 'Admin replied to your comment:' : 'Admin commented on your post:',
        input.message.slice(0, 120),
        post.image_url,
        '/community',
      );
    }
  } catch {
    // Non-critical
  }

  res.status(201).json({ id: Number(result.lastInsertRowid), message: 'Comment posted' });
});

/* ── PATCH /api/admin/community/:id — edit post ─────────── */
adminCommunityRouter.patch('/:id', (req, res) => {
  const id = idParam(req.params.id);
  const schema = z.object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
    description: z.string().trim().max(4000).default(''),
    propertyId: z.coerce.number().int().positive().nullable().optional(),
  });
  const input = validate(schema, req.body);
  const post = one<CommunityPostRow>('SELECT * FROM community_posts WHERE id = ?', id);
  if (!post) throw new HttpError(404, 'Community post not found');

  const nextPropId = input.propertyId === undefined ? post.property_id : input.propertyId;
  if (nextPropId !== null) {
    const prop = one<{ id: number }>('SELECT id FROM properties WHERE id = ?', nextPropId);
    if (!prop) throw new HttpError(400, 'Linked property not found');
  }

  run(
    `UPDATE community_posts
        SET title = ?, description = ?, property_id = ?, updated_at = datetime('now')
      WHERE id = ?`,
    input.title,
    input.description,
    nextPropId,
    id,
  );

  const updated = one<CommunityPostFull>(`${SELECT} WHERE cp.id = ?`, id)!;
  res.json({ post: toPost(updated), message: 'Community post updated' });
});

/* ── PATCH /api/admin/community/:id/report — report/remove ─ */
adminCommunityRouter.patch('/:id/report', (req, res) => {
  const id = idParam(req.params.id);
  const schema = z.object({
    reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(500),
    removeFromFeed: z.boolean().default(true),
  });
  const { reason, removeFromFeed } = validate(schema, req.body);
  const post = one<CommunityPostRow>('SELECT * FROM community_posts WHERE id = ?', id);
  if (!post) throw new HttpError(404, 'Community post not found');

  const nextStatus = removeFromFeed ? 'rejected' : post.status;
  const note = `${removeFromFeed ? '[Reported & Removed]' : '[Reported]'} ${reason}`;
  run(
    `UPDATE community_posts
        SET status = ?, rejection_reason = ?, updated_at = datetime('now')
      WHERE id = ?`,
    nextStatus,
    note,
    id,
  );

  try {
    run(
      `INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, 'community_reported', ?, ?, ?)`,
      post.user_id,
      removeFromFeed ? 'Community post removed' : 'Community post flagged',
      `${post.title} — ${reason}`,
      '/community',
    );
  } catch {
    // Non-critical
  }

  const updated = one<CommunityPostFull>(`${SELECT} WHERE cp.id = ?`, id)!;
  res.json({
    post: toPost(updated),
    message: removeFromFeed ? 'Post reported and removed from Community feed' : 'Post flagged for review',
  });
});

/* ── PATCH /api/admin/community/:id/approve ─────────────── */
adminCommunityRouter.patch('/:id/approve', (req, res) => {
  const id = idParam(req.params.id);
  const post = one<CommunityPostRow>('SELECT * FROM community_posts WHERE id = ?', id);
  if (!post) throw new HttpError(404, 'Community post not found');
  run(
    `UPDATE community_posts SET status = 'approved', rejection_reason = NULL, updated_at = datetime('now') WHERE id = ?`,
    id,
  );
  res.json({ message: 'Post approved' });
});

/* ── PATCH /api/admin/community/:id/reject ──────────────── */
adminCommunityRouter.patch('/:id/reject', (req, res) => {
  const id = idParam(req.params.id);
  const schema = z.object({ reason: z.string().trim().min(1, 'Reason required').max(500) });
  const { reason } = validate(schema, req.body);
  const post = one<CommunityPostRow>('SELECT * FROM community_posts WHERE id = ?', id);
  if (!post) throw new HttpError(404, 'Community post not found');
  run(
    `UPDATE community_posts SET status = 'rejected', rejection_reason = ?, updated_at = datetime('now') WHERE id = ?`,
    reason,
    id,
  );
  res.json({ message: 'Post rejected' });
});

/* ── DELETE /api/admin/community/:id ───────────────────── */
adminCommunityRouter.delete('/:id', (req, res) => {
  const id = idParam(req.params.id);
  const post = one<CommunityPostRow>('SELECT * FROM community_posts WHERE id = ?', id);
  if (!post) throw new HttpError(404, 'Community post not found');
  run('DELETE FROM community_posts WHERE id = ?', id);
  res.json({ message: 'Post deleted' });
});

/* ── PATCH /api/admin/community/:id/reset — undo to pending ─ */
adminCommunityRouter.patch('/:id/reset', (req, res) => {
  const id = idParam(req.params.id);
  const post = one<CommunityPostRow>('SELECT * FROM community_posts WHERE id = ?', id);
  if (!post) throw new HttpError(404, 'Community post not found');
  run(
    `UPDATE community_posts SET status = 'pending', rejection_reason = NULL, updated_at = datetime('now') WHERE id = ?`,
    id,
  );
  res.json({ message: 'Post reset to pending' });
});

/* ── GET /api/admin/community/stats ─────────────────────── */
adminCommunityRouter.get('/stats', (_req, res) => {
  const stats = one<{ pending: number; approved: number; rejected: number }>(
    `SELECT
       SUM(CASE WHEN status='pending'  THEN 1 ELSE 0 END) AS pending,
       SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) AS approved,
       SUM(CASE WHEN status='rejected' THEN 1 ELSE 0 END) AS rejected
     FROM community_posts`,
  );
  res.json(stats ?? { pending: 0, approved: 0, rejected: 0 });
});
