# PaniKoottu — Progress Tracker

Legend: [x] done · [~] in progress · [ ] not started

## Phase 0 — Setup
- [x] Git repository created inside WorkConnect folder
- [x] `.gitignore` (secrets and node_modules excluded)
- [x] Monorepo root `package.json` (npm workspaces)
- [x] `packages/shared` — roles, statuses, 14 Kerala districts, PIN regex
- [x] Firebase project `workconnect-1b77a` (Email/Password + Google enabled, service account key downloaded)
- [x] MongoDB Atlas free cluster + connection string — `npm run test:db` ✅ connected to `panikoottu`
  - Fix: Windows/Node.js DNS issue (querySrv ECONNREFUSED) solved with `DNS_SERVERS=8.8.8.8,1.1.1.1` in `.env`
- [x] Cloudinary account
- [x] Gemini API key
- [~] `.env` files — root `.env` has MongoDB; all keys move into `apps/api/.env` and `apps/web/.env.local` in Phases 1–2

## Phase 1 — Backend foundation
- [ ] NestJS app, Mongo connection, env validation, exception filter
- [ ] Firebase auth guard, Roles guard, `/auth/sync`, `/auth/me`
- [ ] create-admin and seed-categories scripts

## Phase 2 — Frontend foundation
## Phase 3 — Workers & admin approval
## Phase 4 — Discovery
## Phase 5 — Availability & requests
## Phase 6 — Real-time chat & notifications
## Phase 7 — Reviews, reports, admin management
## Phase 8 — AI recommendations & Malayalam voice search
## Phase 9 — Polish & deploy
