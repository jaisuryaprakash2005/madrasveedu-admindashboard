import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
fs.mkdirSync(config.uploadDir, { recursive: true });

export const db = new DatabaseSync(config.dbPath);

// busy_timeout must be set FIRST: all three backends share this file and usually start
// together (`npm run dev`). Switching to WAL needs a lock, and without a timeout the
// backend that loses the race crashed with "database is locked".
db.exec('PRAGMA busy_timeout = 10000;');
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

/**
 * Shared schema. The same statements live in MV-Admin and MV-App backends;
 * every one is idempotent, so whichever backend starts first creates the tables.
 */
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone         TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
    status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked')),
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS properties (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title            TEXT NOT NULL,
    description      TEXT NOT NULL DEFAULT '',
    listing_type     TEXT NOT NULL CHECK (listing_type IN ('sale', 'rent')),
    property_type    TEXT NOT NULL,
    bhk              INTEGER,
    bathrooms        INTEGER,
    area_sqft        INTEGER NOT NULL,
    price            INTEGER NOT NULL,
    locality         TEXT NOT NULL,
    city             TEXT NOT NULL DEFAULT 'Chennai',
    address          TEXT NOT NULL DEFAULT '',
    furnishing       TEXT NOT NULL DEFAULT 'unfurnished',
    amenities        TEXT NOT NULL DEFAULT '[]',
    images           TEXT NOT NULL DEFAULT '[]',
    contact_name     TEXT NOT NULL,
    contact_phone    TEXT NOT NULL,
    posted_by        TEXT NOT NULL DEFAULT 'owner' CHECK (posted_by IN ('owner', 'agent', 'builder')),
    status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    rejection_reason TEXT,
    is_featured      INTEGER NOT NULL DEFAULT 0,
    source           TEXT NOT NULL CHECK (source IN ('website', 'app', 'admin')),
    views            INTEGER NOT NULL DEFAULT 0,
    reviewed_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at      TEXT,
    extra_details    TEXT NOT NULL DEFAULT '{}',
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_properties_status ON properties(status, created_at);
  CREATE INDEX IF NOT EXISTS idx_properties_user ON properties(user_id);

  CREATE TABLE IF NOT EXISTS enquiries (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name        TEXT NOT NULL,
    email       TEXT NOT NULL DEFAULT '',
    phone       TEXT NOT NULL,
    message     TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS shortlists (
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, property_id)
  );

  CREATE TABLE IF NOT EXISTS builders (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    name             TEXT NOT NULL,
    logo             TEXT NOT NULL DEFAULT '',
    operating_areas  TEXT NOT NULL DEFAULT '',
    total_projects   INTEGER NOT NULL DEFAULT 0,
    ongoing_projects INTEGER NOT NULL DEFAULT 0,
    link             TEXT NOT NULL DEFAULT '',
    is_active        INTEGER NOT NULL DEFAULT 1,
    created_at       TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS youtube_links (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    youtube_url TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category    TEXT NOT NULL DEFAULT 'Virtual Tours',
    is_active   INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS site_content (
    id          TEXT PRIMARY KEY,
    section_key TEXT NOT NULL,
    title       TEXT NOT NULL,
    subtitle    TEXT NOT NULL DEFAULT '',
    link        TEXT NOT NULL DEFAULT '',
    is_active   INTEGER NOT NULL DEFAULT 1,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_site_content_section ON site_content(section_key, is_active);

  CREATE TABLE IF NOT EXISTS community_posts (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title            TEXT NOT NULL,
    description      TEXT NOT NULL DEFAULT '',
    image_url        TEXT NOT NULL DEFAULT '',
    property_id      INTEGER REFERENCES properties(id) ON DELETE SET NULL,
    status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    rejection_reason TEXT,
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_community_posts_status ON community_posts(status, created_at);
  CREATE INDEX IF NOT EXISTS idx_community_posts_user   ON community_posts(user_id);

  CREATE TABLE IF NOT EXISTS saved_community_posts (
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id    INTEGER NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, post_id)
  );
  CREATE INDEX IF NOT EXISTS idx_saved_community_posts_user ON saved_community_posts(user_id);

  CREATE TABLE IF NOT EXISTS liked_community_posts (
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id    INTEGER NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, post_id)
  );
  CREATE INDEX IF NOT EXISTS idx_liked_community_posts_user ON liked_community_posts(user_id);

  CREATE TABLE IF NOT EXISTS community_post_enquiries (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id    INTEGER NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id  INTEGER REFERENCES community_post_enquiries(id) ON DELETE CASCADE,
    message    TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_comm_post_enq_post ON community_post_enquiries(post_id, created_at);

  CREATE TABLE IF NOT EXISTS notifications (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type       TEXT NOT NULL DEFAULT 'info',
    title      TEXT NOT NULL,
    message    TEXT NOT NULL DEFAULT '',
    link       TEXT NOT NULL DEFAULT '/community',
    is_read    INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at);
`);

try {
  const cnt = one<{ n: number }>('SELECT COUNT(*) AS n FROM site_content');
  if (cnt && cnt.n === 0) {
    const defaultContent = [
      { id: 'g-1', section_key: 'guide', title: 'Homebuyer Legal Due Diligence Checklist', subtitle: 'EC, Patta, Chitta & TNRERA verification steps', link: '/contact-us' },
      { id: 'g-2', section_key: 'guide', title: 'First-Time Apartment Buyer Guide: Chennai Edition', subtitle: 'Carpet area vs super-builtup ratio & UDS calculations', link: '/contact-us' },
      { id: 'g-3', section_key: 'guide', title: 'NRI Property Investment & FEMA Tax Handbook', subtitle: 'NRE/NRO accounts, PoA execution & tax exemptions', link: '/contact-us' },
      { id: 'g-4', section_key: 'guide', title: 'Tamil Nadu Stamp Duty & Registration Guide (2025-2026)', subtitle: 'Registration charges & guideline values in Tamil Nadu', link: '/contact-us' },
      { id: 'bl-1', section_key: 'blogs', title: 'Chennai Real Estate Market Trends: OMR, Porur & ECR Price Growth', subtitle: 'Market Trends · MadrasVeedu Research', link: '/blogs/chennai-real-estate-trends-2026' },
      { id: 'bl-2', section_key: 'blogs', title: 'How to Verify CMDA & DTCP Approvals for Plots and Flats in Chennai', subtitle: 'Legal Due-Diligence · Legal Desk', link: '/blogs/cmda-approval-checklist' },
      { id: 'bl-3', section_key: 'blogs', title: 'Why UDS (Undivided Share of Land) is the Most Important Number in Chennai', subtitle: 'Buyer Education · Advisory Team', link: '/blogs/uds-undivided-share-importance' },
      { id: 'c-1', section_key: 'careers', title: 'Real Estate Portfolio Advisor', subtitle: 'Advisory & Sales · Chennai (Anna Nagar & OMR)', link: 'mailto:careers@madrasveedu.com' },
      { id: 'c-2', section_key: 'careers', title: 'Full Stack Web & Mobile Engineer', subtitle: 'Technology · Chennai / Hybrid', link: 'mailto:careers@madrasveedu.com' },
      { id: 'c-3', section_key: 'careers', title: 'Field Verification Specialist', subtitle: 'Operations & Legal · Chennai (South & Central)', link: 'mailto:careers@madrasveedu.com' },
      { id: 'c-4', section_key: 'careers', title: 'Digital Marketing & Content Lead', subtitle: 'Growth Marketing · Chennai', link: 'mailto:careers@madrasveedu.com' },
      { id: 'ad-1', section_key: 'ads', title: 'OMR Luxury Flats Festival', subtitle: 'Home Hero Banner · OMR', link: '/properties?locality=OMR' },
      { id: 'ad-2', section_key: 'ads', title: 'Zero Brokerage Owner Homes', subtitle: 'Search Top Strip · Chennai', link: '/properties?listingType=sale' },
    ];
    for (const item of defaultContent) {
      db.exec(
        `INSERT OR IGNORE INTO site_content (id, section_key, title, subtitle, link, is_active)
         VALUES ('${item.id}', '${item.section_key}', '${item.title.replace(/'/g, "''")}', '${item.subtitle.replace(/'/g, "''")}', '${item.link.replace(/'/g, "''")}', 1)`,
      );
    }
  }
} catch {
  // Ignore
}

try {
  db.exec("ALTER TABLE properties ADD COLUMN extra_details TEXT NOT NULL DEFAULT '{}'");
} catch {
  // Column already exists
}

try {
  db.exec("ALTER TABLE site_content ADD COLUMN image_url TEXT NOT NULL DEFAULT ''");
} catch {
  // Column already exists
}

try {
  db.exec(`
    INSERT OR IGNORE INTO site_content (id, section_key, title, subtitle, image_url, link, is_active)
    VALUES
    ('tb-1', 'top_banners', 'Find your veedu in Chennai', 'Homes, flats, villas, plots and commercial spaces — verified by MadrasVeedu.', 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?w=1920&auto=format&fit=crop&q=85', '/properties', 1),
    ('tb-2', 'top_banners', 'Discover Premium Chennai Communities', 'Hand-picked apartments and gated villas across Anna Nagar, Adyar, Velachery, and OMR.', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1920&auto=format&fit=crop&q=85', '/properties?locality=OMR', 1),
    ('tb-3', 'top_banners', 'Verified Plots & Luxury Villas', 'Direct owner & builder listings with 100% admin verification before going live.', 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1920&auto=format&fit=crop&q=85', '/properties?propertyType=villa', 1);

    UPDATE site_content SET image_url = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80' WHERE id = 'ad-1' AND (image_url IS NULL OR image_url = '');
    UPDATE site_content SET image_url = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80' WHERE id = 'ad-2' AND (image_url IS NULL OR image_url = '');
  `);
} catch {}

for (const ddl of [
  "ALTER TABLE users ADD COLUMN username TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE users ADD COLUMN city TEXT NOT NULL DEFAULT 'Chennai'",
  "ALTER TABLE users ADD COLUMN community_onboarded INTEGER NOT NULL DEFAULT 0",
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique ON users(LOWER(username)) WHERE username != ''",
]) {
  try {
    db.exec(ddl);
  } catch {
    // Column or index already exists
  }
}

// Upgrade users table CHECK constraint to allow 'super_admin' if created with older schema
const usersSchema = one<{ sql: string }>("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'");
if (usersSchema && !usersSchema.sql.includes('super_admin')) {
  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec(`
    BEGIN;
    CREATE TABLE users_new (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      name                TEXT NOT NULL,
      email               TEXT UNIQUE COLLATE NOCASE,
      phone               TEXT NOT NULL DEFAULT '',
      password_hash       TEXT NOT NULL,
      role                TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
      status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked')),
      username            TEXT NOT NULL DEFAULT '',
      bio                 TEXT NOT NULL DEFAULT '',
      avatar_url          TEXT NOT NULL DEFAULT '',
      city                TEXT NOT NULL DEFAULT 'Chennai',
      community_onboarded INTEGER NOT NULL DEFAULT 0,
      created_at          TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO users_new (id, name, email, phone, password_hash, role, status, username, bio, avatar_url, city, community_onboarded, created_at)
      SELECT id,
             COALESCE(name, 'Unknown'),
             CASE WHEN email LIKE '%@madrasveedu.local' THEN NULL ELSE email END,
             COALESCE(phone, ''),
             COALESCE(password_hash, ''),
             COALESCE(role, 'user'),
             COALESCE(status, 'active'),
             COALESCE(username, ''),
             COALESCE(bio, ''),
             COALESCE(avatar_url, ''),
             COALESCE(city, 'Chennai'),
             COALESCE(community_onboarded, 0),
             COALESCE(created_at, datetime('now'))
      FROM users;
    DROP TABLE users;
    ALTER TABLE users_new RENAME TO users;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique ON users(LOWER(username)) WHERE username != '';
    COMMIT;
  `);
  db.exec('PRAGMA foreign_keys = ON;');
}

// Kept identical to MV-Website/backend/src/db.ts so any backend can start first on a fresh database.
// Allow nullable property_id + target_user_id on enquiries for community creator callbacks
const enqCols = db.prepare('PRAGMA table_info(enquiries)').all() as Array<{ name: string; notnull: number }>;
const enqPropCol = enqCols.find((c) => c.name === 'property_id');
const enqTargetCol = enqCols.find((c) => c.name === 'target_user_id');
if (enqPropCol?.notnull === 1 || !enqTargetCol) {
  db.exec(`
    PRAGMA foreign_keys = OFF;
    BEGIN;
    CREATE TABLE enquiries_new (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id    INTEGER REFERENCES properties(id) ON DELETE CASCADE,
      user_id        INTEGER REFERENCES users(id) ON DELETE SET NULL,
      target_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      name           TEXT NOT NULL,
      email          TEXT NOT NULL DEFAULT '',
      phone          TEXT NOT NULL,
      message        TEXT NOT NULL DEFAULT '',
      source         TEXT NOT NULL DEFAULT 'property',
      created_at     TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO enquiries_new (id, property_id, user_id, name, email, phone, message, created_at)
    SELECT id, property_id, user_id, name, email, phone, message, created_at FROM enquiries;
    DROP TABLE enquiries;
    ALTER TABLE enquiries_new RENAME TO enquiries;
    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

// Performance indexes (additive, idempotent — safe on existing data).
for (const ddl of [
  'CREATE INDEX IF NOT EXISTS idx_properties_search ON properties(status, listing_type, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_properties_locality ON properties(status, locality)',
  'CREATE INDEX IF NOT EXISTS idx_enquiries_property ON enquiries(property_id)',
  'CREATE INDEX IF NOT EXISTS idx_enquiries_target ON enquiries(target_user_id)',
  'CREATE INDEX IF NOT EXISTS idx_enquiries_created ON enquiries(created_at)',
  'CREATE INDEX IF NOT EXISTS idx_shortlists_property ON shortlists(property_id)',
]) {
  try {
    db.exec(ddl);
  } catch {
    // Column may not exist yet on a very old database; another backend's migration adds it.
  }
}

/** node:sqlite returns loosely typed rows; this narrows them to our row shapes. */
export function one<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}

export function many<T>(sql: string, ...params: (string | number | null)[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}

export function run(sql: string, ...params: (string | number | null)[]) {
  return db.prepare(sql).run(...params);
}
