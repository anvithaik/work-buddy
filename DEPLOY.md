# Deploying Work Buddy

**Live now:** website https://work-buddyy.vercel.app · API https://workbuddy-api-vjss.onrender.com (`/health`)

| Part | Where | Why |
|---|---|---|
| Website (`apps/web`, Next.js) | **Vercel** (free) | made for Next.js |
| API (`apps/api`, NestJS + Socket.IO) | **Render** (free web service) | chat / live notifications need an always-running server (not serverless) |
| Database | MongoDB Atlas (already) | |
| Login | Firebase Auth (already) | |
| Photos | Cloudinary (already) | |

Render free: the API sleeps after 15 minutes without visitors; the first visit after that takes about a minute. Open the API's `/health` once before a demo.

Both builds were tested from a clean `npm ci` (Render command + `NODE_ENV=production` start, Vercel build command).

## 0. Code on `main`
Render and Vercel deploy the `main` branch: merge the Phase 9 pull request first.

## 1. MongoDB Atlas
Security → Network Access → **Add IP Address → Allow access from anywhere** (`0.0.0.0/0`).
Render's free servers have no fixed IP. The database password still protects it.

## 2. Render (API)
1. render.com → sign up with GitHub.
2. **New → Blueprint** → pick the `work-buddy` repository. Render reads `render.yaml`.
3. Fill the secret values from `apps/api/.env`. Copy only what is **inside** the `"…"` quotes: dashboards keep quotes as part of the value (the API now strips them, but keep the values clean).
   - `CORS_ORIGIN`: for now `https://example.com` — changed in step 4.
   - Do **not** add `DNS_SERVERS` (Windows-only workaround).
4. Deploy. When it is live, open `https://<your-api>.onrender.com/health` → `{"status":"ok","database":"connected",…}`.

## 3. Vercel (website)
1. vercel.com → sign up with GitHub → **Add New → Project** → import `work-buddy`. Vercel finds two apps: choose **Import single project** next to **web** (not `api`, not "Services").
2. **Root Directory: `apps/web`** (framework: Next.js, found automatically; the build command comes from `apps/web/vercel.json`).
3. Environment variables — every `NEXT_PUBLIC_…` from `apps/web/.env.local`, except:
   - `NEXT_PUBLIC_API_URL` = the Render address, e.g. `https://workbuddy-api.onrender.com` (no `/` at the end).
4. Deploy → note the address, e.g. `https://work-buddy.vercel.app`.

## 4. Connect them
- Render → workbuddy-api → Environment → `CORS_ORIGIN` = the Vercel address (no `/` at the end) → Save (Render redeploys).
- Firebase Console → Authentication → Settings → **Authorized domains → Add domain** → the Vercel domain (needed for Google login).

## 5. Check
- Home page shows categories and workers (website ↔ API ↔ database).
- Register + verify email, log in with Google, log in as admin → `/admin` with graphs.
- Two browsers: send a chat message → it arrives live (Socket.IO); send a request → bell notification.
- AI Assistant answers (Gemini key on Render).

## If something fails
| You see | Cause | Fix |
|---|---|---|
| Render log: `Failed to parse private key` | `FIREBASE_PRIVATE_KEY` pasted with its quotes | remove the quotes (the API also cleans it since `phase-9-deploy-fix`) |
| Vercel build: `NEXT_PUBLIC_API_URL must be a URL` | variable missing on Vercel | add it, then **Redeploy** |
| Website: "Cannot reach the server" | `CORS_ORIGIN` on Render is not exactly the website address | set it to the address in the browser bar (`https://…`, no `/`), Save **and deploy**; the Render log line `Allowed websites (CORS): …` shows the value in use |
| Google login: `auth/unauthorized-domain` | Vercel domain not in Firebase | Firebase → Authentication → Settings → Authorized domains |

## Later updates
Merge to `main` → Render and Vercel deploy again by themselves.
`NEXT_PUBLIC_…` values are built into the website: after changing one on Vercel, **Redeploy**.
