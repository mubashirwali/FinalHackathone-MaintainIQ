# MaintainIQ — AI-Powered QR Maintenance & Asset History Platform

**Track A — Advanced Full-Stack (SMIT Final Hackathon)**

MaintainIQ gives every physical asset a digital identity: a QR-accessible public page, an
issue-reporting workflow, technician assignment and maintenance tracking, and a permanent
service history. Built with a Node.js/Express API and a React (Vite) frontend.

> **AI Issue Triage**: The spec's mandatory AI Issue Triage capability is intentionally left as
> a clean integration point (see `AI_INTEGRATION.md`) rather than wired to a live key, per your
> request. Everything else in the mandatory Track A scope is fully implemented and working.

---

## 1. Tech Stack

| Layer     | Technology |
|-----------|------------|
| Backend   | Node.js, Express.js |
| Database  | SQLite (via `better-sqlite3`) — zero external setup, file-based, production-capable for this scope |
| Auth      | JWT + bcrypt password hashing |
| File uploads | Multer (local disk storage, served via `/uploads`) |
| QR codes  | `qrcode` npm package, generated server-side as PNG data URLs |
| Frontend  | React 19 + Vite, React Router v6, Axios |
| Styling   | Hand-written CSS design system (no UI framework) — "industrial control panel" theme |

**Why SQLite instead of MongoDB/Postgres?** It requires no external account, connection string,
or hosted service — the whole app runs with `npm install && npm start`, which matters a lot in
an 8-hour hackathon and for your evaluator's setup. The schema (`backend/db.js`) is plain SQL,
so swapping to Postgres later is a `pg` + query-syntax change, not a redesign.

---

## 2. Project Structure

```
maintainiq/
├── backend/
│   ├── server.js              # Express app entrypoint
│   ├── db.js                  # SQLite schema (users, assets, issues, maintenance_records, asset_history)
│   ├── seed.js                # Demo data + accounts
│   ├── middleware/
│   │   ├── auth.js            # JWT authenticate + role authorize
│   │   └── upload.js          # Multer config
│   ├── routes/
│   │   ├── auth.js            # register, login, /me, technician list
│   │   ├── assets.js          # asset CRUD, QR generation (internal, authed)
│   │   ├── issues.js          # assignment + status workflow
│   │   ├── maintenance.js     # maintenance notes
│   │   ├── history.js         # asset history + dashboard summary
│   │   └── public.js          # PUBLIC (no-auth) asset page + issue reporting
│   └── utils/
│       ├── qr.js               # QR code + public URL generation
│       └── history.js          # asset_history logger
└── frontend/
    └── src/
        ├── api/client.js       # Axios instance with JWT interceptor
        ├── context/AuthContext.jsx
        ├── components/         # Layout, ProtectedRoute, Pills
        └── pages/
            ├── Login.jsx / Register.jsx
            ├── Dashboard.jsx
            ├── AssetList.jsx / AssetDetails.jsx    (QR preview/download/copy-link, edit, history)
            ├── IssueList.jsx / IssueDetails.jsx     (assignment, status workflow, maintenance form)
            └── PublicAssetPage.jsx                  (no-login QR landing + report issue)
```

---

## 3. Running Locally

### Backend
```bash
cd backend
npm install
cp .env.example .env
npm run seed     # creates demo admin + technicians + 5 sample assets
npm start         # http://localhost:4000
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev        # http://localhost:5173
```

Open `http://localhost:5173`, log in, and you're in.

### Demo Credentials
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@maintainiq.com | Admin@123 |
| Technician | tech@maintainiq.com | Tech@123 |
| Technician | tech2@maintainiq.com | Tech@123 |

---

## 4. Demonstration Flow (matches the hackathon's expected scenario)

1. Log in as **admin**, go to **Assets → Register Asset**, create "Classroom Projector 01".
2. Open the asset's details page — a QR code, public link, and download button are generated
   automatically.
3. Open the public link (or scan the QR with a phone) — this opens the safe, no-login public
   asset page.
4. On the public page, click **Report an Issue** and describe: *"The projector display is
   flickering and sometimes does not detect HDMI."* (AI triage step is skipped for now — see
   `AI_INTEGRATION.md` for how to plug it in.)
5. Back in the admin dashboard, open **Issues**, see the new issue, and **assign** it to a
   technician.
6. Log in as that **technician**, open the issue, move status to *Inspection Started*, then
   *Maintenance In Progress*.
7. Add a **maintenance note** (parts replaced, cost, final condition).
8. Move status to **Resolved** — this is blocked until a maintenance note exists (enforced
   server-side).
9. The asset automatically returns to **Operational**, `lastServiceDate` updates, and the
   **Asset History** timeline shows every step with actor and timestamp.

---

## 5. Business Rules Implemented

- Duplicate asset codes rejected (`UNIQUE` constraint + explicit check).
- Asset status auto-updates from issue lifecycle events (Issue Reported → Under Inspection →
  Under Maintenance → Operational), per the spec's status table.
- Issue status transitions are a strict state machine (`backend/routes/issues.js`,
  `TRANSITIONS` map) — invalid transitions are rejected with a 400.
- A technician can only update issues assigned to them; admins can manage all.
- An issue **cannot** be marked Resolved without an existing maintenance record.
- Maintenance cost cannot be negative (validated server-side).
- Closed issues cannot be edited until reopened.
- "Mark Critical" immediately sets the asset to **Out of Service**.
- Retired assets remain publicly viewable but block new issue reports.
- The public asset page only ever returns safe fields — no internal notes, technician
  identities, or costs are exposed (see `routes/public.js`).
- Every meaningful action writes an immutable `asset_history` row (actor, action, timestamp) —
  there is no update/delete endpoint for history.

---

## 6. API Overview

See `API.md` for the full endpoint reference. Quick summary:

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET/POST /api/assets`, `GET/PUT /api/assets/:id`, `POST /api/assets/:id/retire`,
  `GET /api/assets/:id/qr`
- `GET /api/issues`, `GET /api/issues/:id`, `POST /api/issues/:id/assign`,
  `POST /api/issues/:id/status`, `POST /api/issues/:id/mark-critical`
- `POST /api/maintenance`, `GET /api/maintenance/issue/:issueId`
- `GET /api/history/asset/:assetId`, `GET /api/history/dashboard`
- **Public (no auth):** `GET /api/public/assets/:code`,
  `POST /api/public/assets/:code/issues`, `GET /api/public/issues/:issueNumber`

---

## 7. What's Deliberately Out of Scope Right Now

- **AI Issue Triage** — placeholder/integration point only, per your instruction to skip AI for
  this pass. See `AI_INTEGRATION.md`.
- Cloud media storage (Cloudinary) — evidence photos are stored on local disk under
  `backend/uploads/`. Swapping to Cloudinary is a small change in `middleware/upload.js`.
- AWS/Docker/CI bonus deployment — not configured; the app is deploy-anywhere (any Node host +
  static frontend host) by design.

These are exactly the kind of things you can layer on in your remaining hackathon time without
touching the core workflow.
