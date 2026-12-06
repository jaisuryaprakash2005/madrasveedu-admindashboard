import cors from 'cors';
import express from 'express';
import { ensureAdminAccount, requireAdmin, requireSuperAdmin } from './auth.js';
import { config } from './config.js';
import './db.js';
import { errorHandler } from './http.js';
import { connectMongo, isMongoConnected } from './mongo.js';
import { adminCommunityRouter } from './routes/community.js';
import { adminsRouter } from './routes/admins.js';
import { authRouter } from './routes/auth.js';
import { contentRouter } from './routes/content.js';
import { dashboardRouter } from './routes/dashboard.js';
import { propertiesRouter } from './routes/properties.js';
import { usersRouter } from './routes/users.js';
import { authLimiter, securityHeaders } from './security.js';

ensureAdminAccount();

const app = express();

app.disable('x-powered-by');
// Behind a reverse proxy (nginx, Render, Railway…) set TRUST_PROXY=1 so rate limits see the real client IP.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
app.use(securityHeaders);
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', fallthrough: false }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'mv-admin-backend', mongodb: isMongoConnected() ? 'connected' : 'disconnected' });
});
app.use('/api/admin/auth/login', authLimiter);
app.use('/api/admin/auth', authRouter);
app.use('/api/admin/admins', requireAdmin, requireSuperAdmin, adminsRouter);
app.use('/api/admin/properties', requireAdmin, propertiesRouter);
app.use('/api/admin/users', requireAdmin, usersRouter);
app.use('/api/admin/community', requireAdmin, adminCommunityRouter);
app.use('/api/admin', requireAdmin, contentRouter);
app.use('/api/admin', requireAdmin, dashboardRouter);

app.use((_req, res) => {
  res.status(404).json({ message: 'Not found' });
});
app.use(errorHandler);

void connectMongo();

app.listen(config.port, () => {
  console.log(`MadrasVeedu Admin API running on http://localhost:${config.port}`);
  console.log(`Database: ${config.dbPath}`);
});
