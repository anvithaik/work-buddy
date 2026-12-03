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
- [x] All 12 keys in `apps/api/.env`
- [x] Live test: server starts, MongoDB connected (`workbuddy`), 8 categories seeded, `/health` ok, `/categories` returns 8, `/auth/me` without/fake token → 401, unknown route → 404 (same JSON error shape)
  - Fix: Atlas blocked new IP (SSL alert 80) → added current IP in Network Access
- [x] Admin created with `npm run create-admin -- <email>` (verified in DB: 1 admin, active)
- [ ] Logged-in flow (`/auth/sync` with a real token) — tested in Phase 2 with the login page

## Phase 2 — Frontend foundation
- [x] Next.js 16 app in `apps/web` (Tailwind 4, shadcn/ui radix-nova, Lucide, RHF + Zod, Axios)
- [x] Brand theme: Midnight Navy + Electric Cyan; Geist + Noto Sans Malayalam fonts
- [x] EN ⇄ മലയാളം toggle (next-intl, cookie-based, Server Action)
- [x] Firebase client auth: email/password (with email verification) + Google
- [x] AuthProvider: signed-out / unverified / needs-profile / ready / error states
- [x] Pages: home, login, register, verify-email, forgot-password, complete-profile
- [x] **Full public Home page:** hero (Get started / Log in), about, facilities & features, how it works (users + workers), service categories (live from API, EN/ML), find & connect, get-started band
- [x] **One common `/dashboard`** for every user after login (no auto-redirect by type); `/admin` only for the admin account; `/worker` only for approved workers. RequireRole guard; GuestOnly on auth pages
- [x] **Design change (your decision):** no role choice at register — everyone starts as **customer**; one account can be customer + worker (`roles: [...]`), "Switch to Worker" on the dashboard + account menu; worker features only after admin approval
- [x] Backend: `role` → `roles` list, RolesGuard checks "has any", migration script `npm run migrate:roles` (2 users migrated)
- [x] `/become-worker` page (placeholder — Worker Registration Form + pending/rejected status come in Phase 3); Google sign-up creates the account automatically
- [x] API error `code` (EMAIL_NOT_VERIFIED, REGISTRATION_REQUIRED, ACCOUNT_SUSPENDED) added to backend
- [x] Root scripts: `npm run dev` (api + web together), build, test, lint
- [x] Typecheck ✅ · Lint ✅ · Production build ✅ (11 routes: /dashboard replaces /customer) · API tests 10/10 ✅
- [x] YOU: fill Firebase web config in `apps/web/.env.local`
- [x] Live test: register (email) → verify → customer dashboard
- [ ] Live test: new Home page (EN/ML), /dashboard after login, "Switch to Worker" button, Google login, admin login, language toggle, logout/login

## Phase 3 — Workers & admin approval
Your decisions: 1–3 categories per worker · required: category, experience, district, PIN, phone, description (30+), profile photo · optional: skills, up to 10 work photos · until approval only the status is shown · notifications saved in DB (bell in Phase 6)

- [x] Shared Zod schemas: worker application, reject reason, upload signature (form + API use the same limits)
- [x] **"Other" category** (your request): 9th category, always last, also on the Home page. Ticking it makes "Which service?" required (2–60 chars); shown as "Other: Welding" to admin/worker
- [x] Cloudinary **signed** upload: `POST /uploads/signature` (secret stays on server, own folder per user, jpg/png/webp, 5 MB check)
- [x] `workerprofiles` collection (status pending/approved/rejected, rejection reason, reviewer, dates)
- [x] `GET/POST /workers/me/application` — submit, or fix + resubmit after rejection
- [x] Admin: `GET /admin/workers?status=`, `GET /admin/workers/counts`, `GET /admin/workers/:id`, `PATCH /admin/workers/:id/approve`, `PATCH /admin/workers/:id/reject` (reason required)
- [x] Approve = profile approved + `worker` role + notification in ONE transaction (all-or-nothing)
- [x] `notifications` collection (type + data, shown in EN/ML later)
- [x] Web: Worker Registration Form (photo uploads, 14-district dropdown, EN/ML), status page (pending / rejected + reason + resubmit / approved → worker side)
- [x] Web: admin dashboard card (pending count), `/admin/workers` tabs, `/admin/workers/[id]` review with Approve / Reject + reason
- [x] API tests 22/22 ✅ (incl. Cloudinary signature vs official docs example) · Lint ✅ · Typecheck ✅ · Build ✅ (13 routes)
- [x] Live test (you): apply as worker → admin rejects with reason → fix + resubmit → admin approves ✅
- Aadhaar verification: discussed, **not added** (your decision — real UIDAI OTP needs a licence; storing full Aadhaar numbers is not allowed)

## Phase 4 — Discovery
## Phase 5 — Availability & requests
## Phase 6 — Real-time chat & notifications
## Phase 7 — Reviews, reports, admin management
## Phase 8 — AI recommendations & Malayalam voice search
## Phase 9 — Polish & deploy
