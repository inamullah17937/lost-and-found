# Lost & Found

> *Lost something. Found something. Help it find its way home.*

A privacy-first, full-stack lost-property reporting and recovery platform built on the MERN stack per the Lost & Found SRS v1.0.

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite, JavaScript (not TypeScript), Tailwind CSS, React Router, React Hook Form + Zod, Axios |
| Backend | Node.js 20+, Express.js 5, Zod, Helmet, CORS, Express Rate Limit, Multer + Sharp, Node-Cron |
| Database | MongoDB 6+ with Mongoose ODM |
| Auth & Security | Signed JWT (`HS256`) in `HttpOnly`, `SameSite=Lax` cookies; `bcrypt` (cost 12); CSRF `X-Requested-With` protection; allow-listed public vs owner DTO serializers |

---

## Prerequisites

- **Node.js 20 LTS** or newer
- **MongoDB 6.0+** (local instance, Docker replica set via `docker-compose.yml`, or MongoDB Atlas)

---

## Quick Start (Local Development)

### 1. Install dependencies
```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure environment
Copy `backend/.env.example` to `backend/.env` and update secrets (`JWT_SECRET`, `MONGODB_URI`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`).

### 3. Seed database
```bash
# Seed categories, default settings, and initial admin account
npm run seed

# Or include demo members, sample lost/found listings, matches, and claim/chat history
npm run seed:demo
```

### 4. Run development servers
```bash
npm run dev
```
- Frontend (Vite dev server): `http://localhost:5173` (proxies `/api` to `http://localhost:5000`)
- Backend REST API: `http://localhost:5000/api/v1`
- OpenAPI / Swagger Docs (non-production): `http://localhost:5000/api/docs`

---

## Docker Setup

```bash
docker compose up --build
```
- Client (Nginx): `http://localhost:5173`
- API Server: `http://localhost:5000`
- MongoDB (`rs0` replica set): `localhost:27017`

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Run backend and frontend concurrently |
| `npm run build` | Build production frontend bundle (`frontend/dist`) |
| `npm start` | Start backend API server (serves `frontend/dist` when `NODE_ENV=production`) |
| `npm run seed` | Seed categories, settings, and admin account |
| `npm run seed:demo` | Seed base data plus demo members, listings, and matches |
| `npm run lint` | Run ESLint (backend) and oxlint (frontend) |
| `npm test` | Run Jest/Supertest integration tests (backend) and Vitest/RTL tests (frontend) |

---

## Demo Credentials (when seeded with `--demo`)

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@lostfound.local` (or `ADMIN_SEED_EMAIL`) | `Admin@123456` (must change on first login) |
| Moderator | `mod@demo.local` | `Demo@12345!` |
| Member | `ayesha@demo.local` | `Demo@12345!` |
| Member | `bilal@demo.local` | `Demo@12345!` |
| Member | `sara@demo.local` | `Demo@12345!` |

---

## Architecture & Folder Structure

```text
Lost & Found/
├── backend/
│   ├── src/
│   │   ├── config/        # Environment, DB connection & transaction helper, constants
│   │   ├── models/        # Mongoose schemas & indexes (13 collections)
│   │   ├── routes/        # Express v1 routers
│   │   ├── controllers/   # HTTP request/response handling
│   │   ├── services/      # Business rules (matching, claims, messaging, storage, audit)
│   │   ├── middleware/    # Auth, RBAC, CSRF, rate limiters, magic-byte upload, validation, errors
│   │   ├── validators/    # Zod request schemas
│   │   ├── serializers/   # Allow-listed public vs owner/staff DTO mappers
│   │   ├── utils/         # State transitions, sanitizers, AppError, structured logger
│   │   ├── jobs/          # Scheduled cron jobs with MongoDB lease locks
│   │   ├── seeds/         # Admin, categories, settings & demo seed script
│   │   ├── app.js         # Express app & middleware pipeline
│   │   └── server.js      # Bootstrap & graceful shutdown
│   └── tests/             # Jest + Supertest + MongoMemoryReplSet SRS test suite
├── frontend/
│   └── src/
│       ├── api/           # Axios instance & per-module API clients
│       ├── components/    # Design system UI, layout, listings, claims, chat, admin
│       ├── content/       # Centralized UI microcopy
│       ├── context/       # AuthContext, NotificationContext, ToastContext
│       ├── hooks/         # useAuth, useDebounce, usePagination, useDocumentTitle
│       ├── pages/         # Public, Auth, Member, and Admin pages
│       ├── routes/        # Code-split route table, ProtectedRoute, RoleRoute, GuestRoute
│       ├── utils/         # Constants, date/error formatters, Zod form validators
│       └── __tests__/     # Vitest + React Testing Library tests
├── docs/
│   ├── ASSUMPTIONS.md     # Architectural decisions & open issues register
│   └── openapi.yaml       # OpenAPI 3.0 specification (served at /api/docs)
└── docker-compose.yml     # MongoDB replica set, Express server, Nginx client
```

---

## Privacy & Security Controls

- **Zero public contact leaks:** Emails, phones, exact location notes, private clues, and moderation notes are excluded from public serializers (`select: false` + allow-list DTOs) and verified by automated sentinel leakage tests.
- **Upload hardening:** MIME + magic-byte validation (`JPEG`/`PNG`/`WebP`), 5 MB per-file cap, UUID filenames, `sharp` re-encoding stripping EXIF/GPS metadata, served outside web root via `/api/v1/files/:key` with `X-Content-Type-Options: nosniff`.
- **Auth & CSRF:** `HttpOnly` signed JWT cookies, `tokenVersion` revocation, per-`(IP, email)` login lockout, `X-Requested-With` CSRF check, and strict Zod + NoSQL operator sanitisation.
