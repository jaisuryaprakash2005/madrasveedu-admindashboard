# MV-Admin — MadrasVeedu Admin Dashboard

The admin panel for **MadrasVeedu.com**, the Chennai property portal. Staff use it to review and approve property listings, moderate community posts, manage users and admins, follow up on leads, and edit site content (ads, builders, careers, blogs, YouTube links, guide).

It is a separate site from the public website (`MV-Website`) and the mobile app (`MV-App`), with its own backend and its own JWT secret, so a website or app login never works here.

```
MV-Admin/
├── backend/    Node.js + TypeScript (Express 5)   → http://localhost:5001
└── frontend/   React 19 + TypeScript (Vite)       → http://localhost:5174
```

---

## Features

| Area | What you can do |
| --- | --- |
| **Dashboard** | Greeting hero with pending-review shortcuts, 8 live stat cards, 7-day submissions chart, website vs app split, breakdown by property type and locality, recent users / properties / enquiries |
| **Properties** | All / Live / Pending / Archive views, search and source filters, review page with gallery and map, approve, reject with a reason, feature, edit, reset, delete (with undo) |
| **Add Property** | Post a listing directly as admin, with photo upload and a Mapbox location picker |
| **Community** | Moderate community posts: approve, reject, report, reset, delete, and manage their enquiries |
| **Leads & Enquiries** | Every enquiry from property pages, contact, careers and community, grouped by source, with CSV export |
| **Users** | Search registered users and block or unblock them |
| **Admins** *(super admin only)* | Add admins, change roles, activate or deactivate, remove |
| **Content** | Ads (hero banners and sponsored ads), Builders & Developers, Careers, YouTube links, Blogs & Articles, MadrasVeedu Guide |
| **Look & feel** | Light and dark theme (toggle in the top bar, remembered per browser), styled background, page transitions, loading skeletons, reduced-motion support |

---

## Mobile friendly

The dashboard works on phones and tablets as well as desktop.

| Screen width | Behaviour |
| --- | --- |
| **> 1200px** | Full sidebar, 4-column stat grid, two- and three-column panels |
| **≤ 1100px** | Panels and the property review page stack into one column |
| **≤ 820px** (tablet / phone) | Sidebar becomes a slide-in drawer (☰ button, ✕ to close, tap outside or press **Esc**); page scroll is locked while it is open. A **bottom navigation bar** appears with Home, Pending (with badge), a large **＋ Add** button, Leads and Menu. Inputs use 16px text so iOS does not zoom in on focus |
| **≤ 600px** | Dialogs open as **bottom sheets**; the undo toast spans the screen above the bottom bar |
| **≤ 480px** | Compact top bar (Log out moves into the drawer), 2-column stat cards, full-width hero buttons |

Tables scroll sideways on small screens. Safe-area insets are respected on notched phones.

To test, open the dev server in Chrome, press **F12**, then **Ctrl + Shift + M** for the device toolbar. To use it on a real phone on the same Wi-Fi, run the frontend with `npm run dev -- --host` and open the **Network** URL Vite prints.

---

## Tech stack

**Frontend:** React 19, React Router 7, TypeScript, Vite, Mapbox GL, plain CSS (one design-system file, no UI framework), oxlint.

**Backend:** Express 5, TypeScript (run with `tsx` in dev), JWT auth with bcrypt-hashed passwords, Zod validation, Multer uploads (optionally to Cloudinary), Node's built-in `node:sqlite` for the shared database, plus MongoDB through Mongoose.

---

## Requirements

- **Node.js 22.13 or newer** (the backend uses the built-in `node:sqlite`)
- A MongoDB connection string (for example MongoDB Atlas)
- Optional: a Cloudinary account for image hosting and a Mapbox token for maps

---

## Setup

From the repository root you can install everything at once:

```bash
cd MadrasVeedu
npm run install:all
```

Or install just the admin panel:

```bash
cd MadrasVeedu/MV-Admin/backend  && npm install
cd ../frontend                    && npm install
```

### Environment variables

Copy `backend/.env.example` to `backend/.env` and fill it in:

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (default `5001`) |
| `ADMIN_JWT_SECRET` | Long random string used to sign admin tokens. Must differ from the website and app secrets |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First super-admin account, created on first start if it does not exist. **Change the password** |
| `CORS_ORIGINS` | Comma-separated allowed origins (default `http://localhost:5174`) |
| `MONGODB_URI` | MongoDB connection string |
| `CLOUDINARY_URL` | Optional. When set, uploaded images go to Cloudinary instead of `data/uploads` |
| `DB_PATH`, `UPLOAD_DIR` | Optional. Default to `../../data/madrasveedu.db` and `../../data/uploads`, shared with the other backends |

Create `frontend/.env` with:

| Variable | Purpose |
| --- | --- |
| `VITE_MAPBOX_TOKEN` | Mapbox public token for the location picker and map previews |
| `VITE_API_TARGET` | Optional. Where the dev server proxies `/api` and `/uploads` (default `http://localhost:5001`) |

Never commit real `.env` files.

### Run in development

```bash
# from the repository root: API + admin frontend together
npm run dev:admin
```

Or in two terminals:

```bash
cd MV-Admin/backend  && npm run dev    # http://localhost:5001
cd MV-Admin/frontend && npm run dev    # http://localhost:5174
```

Open http://localhost:5174 and sign in with the admin account from `backend/.env`.

To load demo listings, owners and pending items into the approval queue:

```bash
cd MV-Admin/backend && npm run seed
```

### Build for production

```bash
cd MV-Admin/backend  && npm run build && npm start
cd MV-Admin/frontend && npm run build     # static files in frontend/dist
```

Serve `frontend/dist` from any static host and route `/api` and `/uploads` to the backend.

---

## Scripts

| Where | Script | What it does |
| --- | --- | --- |
| backend | `npm run dev` | Start the API with auto-reload |
| backend | `npm run build` / `npm start` | Compile to `dist/` and run it |
| backend | `npm run typecheck` | Type-check without emitting |
| backend | `npm run seed` | Insert demo data (safe to run again) |
| frontend | `npm run dev` | Vite dev server on port 5174 |
| frontend | `npm run build` | Type-check and build to `dist/` |
| frontend | `npm run preview` | Preview the production build |
| frontend | `npm run lint` | Lint with oxlint |

---

## Project structure

```
frontend/src/
├── App.tsx               Routes (each page is lazy-loaded)
├── index.css             Design system: tokens, layout, components, dark theme, responsive rules
├── components/
│   ├── Layout.tsx        Sidebar, top bar, mobile drawer and bottom navigation
│   ├── AnimatedNumber.tsx, StatusBadge.tsx, ConfirmDialog.tsx, RejectDialog.tsx,
│   ├── UndoToast.tsx, EditPropertyModal.tsx, LocationPickerModal.tsx, PropertyMapPreview.tsx
├── lib/                  api client, auth context, theme hook, formatters, CSV export, types
└── pages/                Dashboard, Properties, PropertyReview, AddProperty, Users, Admins,
                          Enquiries, CommunityManager, AdsManager, BuildersManager,
                          SectionManager (careers / blogs / guide), YoutubeManager, Login

backend/src/
├── index.ts              Express app, security headers, CORS, route mounting
├── auth.ts, security.ts  JWT auth, admin / super-admin guards, login rate limit
├── db.ts, mongo.ts       SQLite (shared schema) and MongoDB connections
├── upload.ts             Multer + optional Cloudinary
├── seed.ts               Demo data
└── routes/               auth, admins, properties, users, community, content, dashboard
```

---

## API overview

Every route except login needs an `Authorization: Bearer <token>` header.

| Base path | Endpoints |
| --- | --- |
| `/api/admin/auth` | `POST /login`, `GET /me` |
| `/api/admin/properties` | `GET /`, `GET /:id`, `POST /`, `POST /upload-images`, `PATCH /:id`, `PATCH /:id/approve`, `PATCH /:id/reject`, `PATCH /:id/feature`, `PATCH /:id/reset`, `DELETE /:id` |
| `/api/admin/community` | `GET /`, `GET /stats`, `GET /enquiries`, `PATCH /:id`, `PATCH /:id/approve`, `PATCH /:id/reject`, `PATCH /:id/report`, `PATCH /:id/reset`, `DELETE /:id`, enquiry routes |
| `/api/admin/users` | `GET /`, `PATCH /:id/status` |
| `/api/admin/admins` *(super admin)* | `GET /`, `POST /`, `PATCH /:id/role`, `PATCH /:id/status`, `DELETE /:id` |
| `/api/admin` | `GET /stats`, `GET /enquiries`, builders, YouTube links and `content/:sectionKey` (careers, blogs, guide) CRUD |
| `/api/health` | Service and MongoDB status |

---

## How approval works

1. A user posts a property on the website or in the app. It is saved as `pending`, with a `source` of `website` or `app`.
2. Pending listings are hidden from the public. They show up in **Pending Approvals**, oldest first, and on the dashboard.
3. An admin opens the listing and either **approves** it (it goes live on the website and app at once) or **rejects** it with a reason the owner can see.
4. If an owner edits a live listing, it goes back to `pending`.

---

## Troubleshooting

- **"database is locked" on start:** all three backends share one SQLite file. Start them together with `npm run dev` from the root, or wait a moment and restart.
- **Login works but every page says "Unauthorized":** the token was signed with a different `ADMIN_JWT_SECRET`. Log out and sign in again.
- **Map is blank:** set `VITE_MAPBOX_TOKEN` in `frontend/.env` and restart Vite.
- **CORS errors in production:** add your admin site's origin to `CORS_ORIGINS`.
