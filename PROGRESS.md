# Work Buddy — Progress Tracker

Legend: [x] done · [~] in progress · [ ] not started

## Phase 0 — Setup
- [x] Git repository created inside WorkConnect folder
- [x] `.gitignore` (secrets and node_modules excluded)
- [x] Monorepo root `package.json` (npm workspaces)
- [x] `packages/shared` — roles, statuses, 14 Kerala districts, PIN regex
- [x] Firebase project `workconnect-1b77a` (Email/Password + Google enabled, service account key downloaded)
- [x] MongoDB Atlas free cluster + connection string — `npm run test:db` ✅ connected (database now `workbuddy` — re-run to confirm)
  - Fix: Windows/Node.js DNS issue (querySrv ECONNREFUSED) solved with `DNS_SERVERS=8.8.8.8,1.1.1.1` in `.env`
- [x] Cloudinary account
- [x] Gemini API key
- [~] `.env` files — root `.env` has MongoDB; all keys move into `apps/api/.env` and `apps/web/.env.local` in Phases 1–2

## Phase 1 — Backend foundation
- [x] NestJS 12 app in `apps/api` (removed CLI extras not in plan: @nestjs/observe, @nestjs/mau)
- [x] Env validation with Zod (`src/config/env.schema.ts`) — verified: app refuses to start when keys are missing
- [x] MongoDB connection (Mongoose) with DNS workaround + connection logs
- [x] Global exception filter → one JSON error shape + logs
- [x] Global Zod validation (NestJS built-in `StandardSchemaValidationPipe`)
- [x] FirebaseAuthGuard (secure by default, `@Public()` opt-out, email verification, suspended check) + RolesGuard
- [x] `POST /auth/sync`, `GET /auth/me`, `GET /categories`, `GET /health`
- [x] Scripts: `create-admin`, `seed:categories` (8 categories, EN + ML)
- [x] Build ✅ · Tests 10/10 ✅ · Lint 0 errors ✅
- [ ] YOU: add Cloudinary + Gemini keys to `apps/api/.env`
- [ ] Live test: start server, seed categories, `/health`, `/categories`, `/auth/me` (401), create admin

## Phase 2 — Frontend foundation
## Phase 3 — Workers & admin approval
## Phase 4 — Discovery
## Phase 5 — Availability & requests
## Phase 6 — Real-time chat & notifications
## Phase 7 — Reviews, reports, admin management
## Phase 8 — AI recommendations & Malayalam voice search
## Phase 9 — Polish & deploy
