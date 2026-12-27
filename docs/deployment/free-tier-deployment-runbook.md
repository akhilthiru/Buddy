# Free-Tier Production Deployment Runbook

This runbook documents the zero-cost deployment setup for **Buddy (Flatmate)** using:
- **Backend + PWA + WebSockets (`/ws`)**: Render Free Web Service (Docker, Singapore)
- **PostgreSQL Database**: Neon Free Tier (Singapore)
- **Object Storage & Image CDN**: Cloudflare R2 (or Backblaze B2; S3-compatible API)
- **Static Marketing Site (`landing-site/`)**: Cloudflare Pages (`*.pages.dev`)
- **CI/CD & Daily Backups**: GitHub Actions
- **Monitoring & Error Tracking**: Better Stack Free + Sentry Developer Free

---

## 1. Pre-Deployment Preparation Summary

The following production-readiness changes are included in this repository:
- **S3-compatible storage (`src/modules/storage/photo-storage.service.ts`)**: Uses `S3PhotoStorageService` when `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY` are configured; falls back to `LocalPhotoStorageService` in local dev/test. Enforces server-side **magic-byte validation** for JPEG, PNG, WebP, and GIF.
- **Containerization (`Dockerfile`, `.dockerignore`)**: Runs `node:22-alpine` as non-root `node` user via `node --experimental-strip-types src/server.ts` with `/healthz` healthcheck.
- **Production Guards (`src/app.ts`, `src/database/postgres-store.ts`, `src/modules/auth/auth.service.ts`)**:
  - Request body size limits (`8 MB` upload routes, `256 KB` standard JSON routes -> HTTP `413`).
  - `/test-console` disabled (`404`) when `NODE_ENV=production` (unless `DISABLE_TEST_CONSOLE=false`).
  - `seedDevelopmentData()` disabled in production unless `SEED_DEMO_DATA=true`.
  - Production fails fast if PostgreSQL cannot connect (no silent volatile fallback).
  - Closed-beta OTP preview toggle via `ALLOW_DEV_OTP_PREVIEW=true` (generates random 6-digit OTP and displays preview in UI until an SMS gateway is integrated).
  - `__Host-refresh_token` (`HttpOnly; Secure; SameSite=Strict; Path=/`) enforced in production.

---

## 2. Step-by-Step Provisioning

### Step A: Neon PostgreSQL (Free)
1. Create a Neon project in **Singapore (`aws-ap-southeast-1`)**.
2. Copy the connection string (`postgresql://...?sslmode=require`).
3. Do **not** run manual schema edits—the app runs `migrations/001`–`005` automatically on startup via `DatabaseMigrator.runUp()`.

### Step B: Cloudflare R2 (or Backblaze B2)
1. Create bucket `buddy-media-prod`.
2. Generate an API token scoped strictly to **Object Read & Write** on `buddy-media-prod`.
3. Enable R2 public `r2.dev` subdomain (or custom domain `cdn.<domain>`) and set `S3_PUBLIC_BASE_URL` (no trailing slash).
4. Set an R2 **Lifecycle Rule** on prefix `backups/db/` to expire objects after **30 days** so backups stay within the 10 GB free tier.

### Step C: Render Web Service (Free)
1. Generate production secrets locally:
   ```bash
   openssl rand -hex 32 # JWT_SECRET
   openssl rand -hex 32 # JWT_REFRESH_SECRET
   openssl rand -hex 32 # ENCRYPTION_KEY (must be 64 hex chars)
   openssl rand -hex 32 # HMAC_SALT
   openssl rand -hex 32 # COOKIE_SECRET
   ```
2. Create a **Web Service** on Render connected to `akhilthiru/Buddy` (`main` branch, **Docker** runtime, **Singapore** region, **Free** instance).
3. Set **Health Check Path** to `/healthz`.
4. Configure Environment Variables:
   - `NODE_ENV=production`
   - `PORT=3000`
   - `CORS_ORIGIN=https://<your-render-service>.onrender.com`
   - `DATABASE_URL=<neon-connection-string>`
   - `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ENCRYPTION_KEY`, `HMAC_SALT`, `COOKIE_SECRET`
   - `ALLOW_DEV_OTP_PREVIEW=true` *(set `false` once SMS provider is wired)*
   - `SEED_DEMO_DATA=false`
   - `DISABLE_TEST_CONSOLE=true`
   - `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`
   - `S3_REGION=auto`
   - `S3_BUCKET=buddy-media-prod`
   - `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`
   - `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash-lite`
   - `GEOAPIFY_API_KEY`
5. Deploy and verify `GET https://<your-render-service>.onrender.com/healthz` returns `{"status":"UP",...}`.

### Step D: Cloudflare Pages (`landing-site/`)
1. Update `DEFAULT_PROD_APP_URL` in `landing-site/app.js` to your live Render PWA URL.
2. Create a Cloudflare Pages project connected to your repo:
   - **Root directory**: `landing-site`
   - **Build command**: *(blank)*
   - **Output directory**: `.`
3. Verify `https://<project>.pages.dev` opens cleanly and **Install app** redirects to `<APP_URL>/?install=1`.

### Step E: GitHub Actions & Monitoring
1. In GitHub **Settings → Secrets and variables → Actions**:
   - **Variables**: `ENABLE_CLOUDFLARE_DEPLOY=true`, `ENABLE_RENDER_DEPLOY=true`, `ENABLE_DB_BACKUPS=true`, `CLOUDFLARE_PAGES_PROJECT=<project>`
   - **Secrets**: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `RENDER_DEPLOY_HOOK_URL`, `DATABASE_URL`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
2. Add `GET https://<your-render-service>.onrender.com/healthz` monitor in **Better Stack** (3-min interval) or **UptimeRobot** (5-min interval).

---

## 3. Rollback & Restore Procedures

- **App Rollback:** Use Render Dashboard → **Rollback** to previous deploy (or `git revert` on `main`). For `landing-site/`, use Cloudflare Pages → **Rollback**.
- **Database Migration Rollback:** Create a Neon branch snapshot before applying new migrations; run `npm run db:migrate` reversal or restore from the latest R2 backup:
  ```bash
  aws s3 cp s3://$S3_BUCKET/backups/db/<latest>.dump ./restore.dump --endpoint-url "$S3_ENDPOINT"
  pg_restore --clean --if-exists --no-owner --dbname="$NEW_NEON_DATABASE_URL" ./restore.dump
  ```

