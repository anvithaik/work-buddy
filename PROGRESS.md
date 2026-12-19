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
Your decisions: nearest first (same PIN → nearby PIN) + rating, with a sort dropdown · worker phone **hidden** on the public profile (shared after a request is accepted — Phase 5) · "Load more" button, 12 per page · Find Workers / Profile / Services public, Saved workers needs login

- [x] `GET /workers` public search: text (name, skills, description, category EN/ML, "Other" name), category, district, PIN, min experience, min rating, availability; sort best / rating / experience / newest; only **approved + active** workers; no phone/email in results
- [x] `GET /workers/:id` public profile (404 if not approved), `GET /workers/category-counts`
- [x] Favorites API: `GET /favorites`, `GET /favorites/ids`, `PUT /favorites/:workerId`, `DELETE /favorites/:workerId` (can't save yourself, no duplicates)
- [x] Web: `/workers` (filters in the URL → shareable links, Load more, empty + error states), `/workers/[id]` profile (portfolio, facts, "phone shared after accept" note), `/services` (category + worker count), `/dashboard/favorites`
- [x] ♥ Save button on every worker card/profile (logged out → asks to log in first)
- [x] Home: search box (service + district) in the hero, "Top-rated workers" section; category cards open Find Workers
- [x] Navbar: Find workers + Services links; account menu: Saved workers; dashboard quick links
- [x] Fix: account menu no longer thinks `/workers` (public search) is the worker side
- [x] Fix (your test): no ♥ on your own worker profile (`/favorites/ids` also returns `ownWorkerId`); other ♥ errors now show the API's real reason
- [x] API tests 28/28 ✅ · Lint ✅ · Typecheck ✅ · Build ✅ (17 routes) · EN/ML keys 304 = 304 ✅
- [ ] Live test (you): Home search → results → filters/sort → profile → ♥ save → Saved workers → remove; Services page; Malayalam
## Phase 5 — Availability & requests (branch `phase-5-booking`)
Your decisions: slots = date + start–end time (up to 30 days ahead) · no slots → customer gives a preferred date (+ optional time) · Offline worker = no requests, Busy = allowed with a warning · Pending → Accepted → In progress → Completed; customer cancels while pending/accepted, worker cancels after accepting (reason required) · BOTH phone numbers shown only after accept · slot booked only on accept, other pending requests for that slot rejected automatically · pending request past its date → Expired · no problem photos

- [x] Shared: `REQUEST_STATUSES` + `expired`, slot/request/reject/cancel schemas, `REQUEST_TRANSITIONS` (who may do what, when), Indian-time helpers (`istMoment`, `istToday`)
- [x] `availabilityslots` + `servicerequests` collections (status history for the timeline)
- [x] API: `GET /availability`, `PATCH /availability/status`, `POST/DELETE /availability/slots`, public `GET /workers/:id/slots`
- [x] API: `POST /requests`, `GET /requests/mine`, `GET /requests/incoming`, `GET /requests/:id`, `PATCH /requests/:id/accept|reject|start|complete|cancel`
- [x] Accept = request accepted + slot booked + other requests for the slot rejected + notifications in ONE transaction; complete = +1 "Jobs completed"
- [x] Notifications saved: new request, accepted, rejected, cancelled, completed
- [x] Web: booking card on worker profile (free slots, Request service), request form, My requests, worker Requests, request detail (timeline, phones after accept, buttons), worker Availability page; dashboard + menu links
- [x] API tests 47/47 ✅ · Lint ✅ · Typecheck ✅ · EN/ML keys 426 = 426 ✅ · new endpoints checked live (public slots, 401 without login)
- [x] Production build ✅ (23 routes)
- [x] Live test (you): worker sets Available + adds slots → customer requests → worker accepts → phones shown → start → complete; reject; cancel; Offline blocks requests

## Phase 6 — Real-time chat & notifications (branch `phase-6-chat-notifications`)
Your decisions: customer starts a chat from a worker profile any time (Offline worker → a note); worker starts one only from a request · one chat per customer + worker · text (1000 chars) and/or 1 photo per message · seen ticks only (✓ / ✓✓), no typing indicator · bell + live popup, latest 20, click = open + mark read, "Mark all as read", names in the text · separate 💬 icon with unread count (messages not in the bell)

- [x] Socket.IO gateway: login token checked on connect (bad token → disconnected), each user joins their own room `user:<id>`
- [x] Notifications pushed live ONLY after the database transaction commits (failed/retried transaction → no wrong popup); request notifications now carry the person's name
- [x] API: `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`
- [x] `conversations` + `messages` collections; API: `POST /conversations`, `POST /conversations/from-request/:id`, `GET /conversations`, `GET /conversations/unread-count`, `GET /conversations/:id`, `GET /conversations/:id/messages?before=`, `POST /conversations/:id/messages`, `PATCH /conversations/:id/read`
- [x] Send = REST, receive = live socket events (`message`, `read`, `notification`); chat photos in Cloudinary `workbuddy/chat/<userId>`
- [x] Web: 🔔 bell + 💬 icon in the navbar, `/messages` list, `/messages/[id]` chat (load older, photo, ✓/✓✓, Enter to send), Chat buttons on worker profile + request page
- [x] Security: `ws` updated via npm override (0 vulnerabilities)
- [x] API tests 58/58 ✅ · Lint ✅ · Typecheck ✅ · EN/ML keys 465 = 465 ✅ · checked live (401 without login, bad socket token dropped)
- [x] Production build ✅ (25 routes)
- [x] Live test (you): two accounts chat (text + photo, ✓✓ when seen), bell popup when a request is sent/accepted

## Phase 7 — Reviews, reports, admin management (branch `phase-7-reviews-admin`)
Your decisions: review only after Completed, one per request, cannot be changed · stars required, comment optional · no worker reply · name shown as "First L." · reports from both sides (customer → worker from the profile; worker → customer from a request, and → a review about them) · reason from a list + explanation · suspend → open requests cancelled automatically · categories: hide/show only, no delete

- [x] Shared: review / report / admin schemas (`createReviewSchema`, `createReportSchema`, `suspendUserSchema`, `resolveReportSchema`, `categoryInputSchema`, `CATEGORY_ICONS`, `shortName`, `slugify`)
- [x] `reviews` collection (unique per request) — review + worker rating recalculated + 🔔 to the worker in ONE transaction
- [x] API: `POST/GET /requests/:id/review`, public `GET /workers/:id/reviews?page=`
- [x] `reports` collection (one OPEN report per person per target — partial unique index); API: `POST /reports`
- [x] Admin API: `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/:id/suspend|activate`, `GET /admin/reports`, `PATCH /admin/reports/:id/resolve` (hide review / suspend / close + note), `GET /admin/requests`, `GET/POST/PATCH /admin/categories`
- [x] Suspend: account blocked + open requests cancelled (slot freed, other person told) in one transaction; live connections closed
- [x] Web: review form + stars on the request page, reviews on the worker profile, Report buttons, admin dashboard numbers + shortcuts, admin Users / Reports / Categories / Requests pages
- [x] API tests 69/69 ✅ · Lint ✅ · Typecheck ✅ · EN/ML keys 603 = 603 ✅ · checked live (public reviews 200, admin/report routes 401 without login)
- [x] Production build ✅ (29 routes)
- [x] Live test (you): review → report → admin hide review / suspend / activate → categories → requests

## Phase 8 — AI Assistant, voice & direct calling (branch `phase-8-ai-voice`)
Your decisions: a separate AI Assistant page, logged-in users only · ChatGPT-style chat, text + 🎤 mic (Malayalam / English) · voice replies with the browser's voice (no Malayalam voice on the device → text only, with a note) · history + New chat saved in the database · AI asks until service + place (district or PIN) + date are known · only REAL workers, status "Available"; booked at that day/time → left out; a free slot that day ranks first · distance from PIN/district (no km) · score: rating 30 · location 25 · availability 20 · experience 15 · completed jobs 10 (+10 skill bonus) · Home search unchanged · 📞 Call = `tel:` link with the worker's real number, logged-in users only (logged out → login, then back)

- [x] Shared: `aiMessageSchema`, `AI_LIMITS`, `AI_SCORE_WEIGHTS`, `DISTANCE_LABELS`, `workerPhonesSchema`, error codes `AI_UNAVAILABLE` / `AI_RATE_LIMIT` / `AI_CHAT_FULL`
- [x] API: `GET /workers/phones?ids=` (login needed; only approved + active workers; invalid number → null)
- [x] Gemini over REST (`GEMINI_MODEL`, default `gemini-3.5-flash` → `GEMINI_FALLBACK_MODEL` `gemini-3.5-flash-lite` when busy), 20 s timeout, JSON answer with a fixed schema
- [x] Every AI value checked (unknown category/district, bad PIN, date outside today…+30, bad time → dropped and asked again); result messages written by OUR code from real numbers
- [x] Matching: Available workers of the category in the district / postal area, own profile left out, that day's slots + accepted jobs checked, top 5; nobody free → suggests the nearest day with a free slot
- [x] `aichats` collection (20 chats per user, 60 messages per chat); API: `GET /ai/chats`, `GET /ai/chats/:id` (fresh worker cards), `POST /ai/message`, `DELETE /ai/chats/:id`; 10 messages / minute per user
- [x] Web: `/assistant` (history sidebar / slide-in on phones, New chat, bubbles, 🔊 per message + auto voice, mic with മലയാളം/English, worker cards: View profile · Chat · Call · Contact worker), navbar + dashboard links
- [x] "Contact worker" opens the request form pre-filled (service, slot or date/time, district, PIN, job description)
- [x] 📞 Call buttons on worker cards, worker profile and AI cards
- [x] API tests 90/90 ✅ (21 new AI tests) · Lint ✅ · Typecheck ✅ · EN/ML keys 664 = 664 ✅
- [x] Production build ✅ (30 routes)
- [x] Live test (you): Call button (logged out → login, logged in → dialer), AI chat follow-ups, recommendations, mic + voice, Contact worker pre-fill, history / New chat / delete
- [x] Fix (branch `phase-8-gemini-fix`): "AI busy" error — the models' default "thinking" took over 40 s. Now `thinkingLevel: low` (~2–6 s), main model busy (503) → one retry after 1.5 s; quota used up (429), still busy or slower than 10 s → the fallback (25 s) · 6 new tests (API tests 96/96)

## Phase 9 — UI redesign, polish & deploy (branch `phase-9-redesign-deploy`, started from `phase-8-gemini-fix`)
Your decisions: finish the UI redesign in this phase (Gemini fix push later)

- [x] Step 1: redesign (Indigo + Coral, sidebar for logged-in pages, `(app)` route group) brought onto Phase 8; conflicts solved; `/assistant` moved into the sidebar layout + "AI Assistant" in the customer/worker menu; assistant colours updated · Lint ✅ · Typecheck ✅ · EN/ML keys 669 = 669 ✅ · Production build ✅ (30 routes)
- [ ] Live test (you): every page in the new design (desktop + phone)
- [x] Dev fix: the browser calls the API on the same address as the page (localhost / WiFi IP) → no IP edits after a WiFi change; API allows home-network origins in development only
- [~] Step 2: finish the redesign + polish
  - [x] 404 page (navbar + footer, EN/ML, Home + Find workers buttons)
  - [x] Phone navbar: logo name + language label hidden below 640px (was wider than the screen)
  - [x] Home search: "All districts" left-aligned; ML "report this worker" uses തൊഴിലാളി
  - [x] Checked with Chrome screenshots: Home, Find workers, Services, Login, Register, Worker profile, 404 at 360 / 768 / 1280 px, EN + ML → no sideways scroll
  - [ ] Logged-in pages (dashboard, worker, admin, messages, assistant) — you check on the phone
- [x] Login: the admin always lands in the admin panel (a `?next=` from a public page no longer sends the admin to Home); Home button says "Open admin panel" for the admin
- [x] Admin graphs (your request): requests per day + new users per day (last 30 days, Indian dates, hover/tap tooltip), requests by status, approved workers per service — from `GET /admin/stats` (`daily`, `workersByCategory`), hand-made bars (no chart library) · API tests 98/98 ✅ · EN/ML keys 683 = 683 ✅
- [x] "Your account" moved from the dashboard to the sidebar → click = `/account` "My profile" (every logged-in user): photo/initials, name, type, email, mobile, member since; "My profile" in the account menu
- [x] Edit profile (your request): name + mobile → `PATCH /auth/me` (own account only; email/roles can't change; empty mobile removes it; worker contact phone + request phones untouched) · 5 new tests · API tests 103/103 ✅ · EN/ML keys 691 = 691 ✅
- [~] Step 3: deploy — your decision: **Vercel (website) + Render (API, free)**
  - [x] `render.yaml` (Render Blueprint, Singapore, health check `/health`, secrets typed in the dashboard) + `apps/web/vercel.json` (builds the shared package first) + `DEPLOY.md` (steps)
  - [x] Tested from a clean `npm ci`: Render build ✅ · start with `NODE_ENV=production` ✅ (health ok, CORS allows the Vercel address, WiFi addresses blocked, Socket.IO handshake ok) · Vercel build ✅
  - [x] You: merge Phase 9 → Atlas 0.0.0.0/0 → Render → Vercel → CORS_ORIGIN + Firebase authorized domain
  - [x] **Live:** website https://work-buddyy.vercel.app · API https://workbuddy-api-vjss.onrender.com — checked: `/health` ok + database connected; CORS allows the website (data, login request, Socket.IO)
  - [x] Fixes found while deploying (branch `phase-9-deploy-fix`): Firebase key accepted however it is pasted (quotes / `\n` as text / line breaks); `CORS_ORIGIN` tolerates quotes, a trailing `/` and spaces, and the API logs the allowed websites at start · 10 new tests · API tests 113/113 ✅
  - [ ] Live test (you): login (Google + email), admin graphs, chat, AI assistant, phone
