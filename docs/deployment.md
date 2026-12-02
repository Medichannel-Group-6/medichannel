# Deployment guide — MediChannel

Everything runs on free plans, and every step happens in a browser. Docker is not needed on your
PC: Render builds `backend/Dockerfile` on its own servers.

```
Browser ──HTTPS──▶ Vercel (Next.js: pages, /api/auth/*, /api/proxy/*) ──HTTPS──▶ Render (Spring Boot API) ──TLS──▶ Neon (PostgreSQL)
Browser ──wss────────────────────────────────────────────────────────────────▶ Render (/ws, STOMP)
```

Order: **Neon** (database) → **Render** (API) → **Vercel** (frontend) → back to Render to set
`FRONTEND_URL`. Deploy from the `main` branch.

---

## 1. Prepare the secrets

Generate these once and keep them somewhere safe (a password manager). Never commit them.

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```
→ `JWT_SECRET` (the same value goes to Render **and** Vercel).

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
→ `APP_ENC_KEY`. Run it again for `APP_HMAC_KEY`; the two keys must be **different**.

Also choose `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `SEED_DEFAULT_PASSWORD`. Both passwords need
8+ characters with a letter, a digit and a symbol.

> Use new production values. Do not reuse the keys from your local `backend/.env`.
> `APP_ENC_KEY` and `APP_HMAC_KEY` can never change once real data exists: data encrypted with
> the old key cannot be read with a new one.

---

## 2. Neon (PostgreSQL)

1. Sign in at https://neon.tech and **Create project**. Choose PostgreSQL 16 or newer and the
   region **AWS Asia Pacific (Singapore)**, close to the Render region below.
2. Open **Connection details**. Turn off **Connection pooling**, so the host name has no
   `-pooler` in it.
3. From the connection string `postgresql://<user>:<password>@<host>/<database>?sslmode=require`,
   build the three values:

| Render variable | Value |
|---|---|
| `DB_URL` | `jdbc:postgresql://<host>/<database>?sslmode=require` |
| `DB_USERNAME` | `<user>` |
| `DB_PASSWORD` | `<password>` |

The tables are created automatically on the API's first start (`schema.sql`).

---

## 3. Render (Spring Boot API)

1. Sign in at https://render.com with GitHub and allow access to the repository.
2. **New → Blueprint** → pick the repository. Render reads `render.yaml` from the repository root
   and shows one web service, `medichannel-api` (Docker, free plan, Singapore).
3. Fill in the variables it asks for:

| Variable | Value |
|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | from step 2 |
| `JWT_SECRET`, `APP_ENC_KEY`, `APP_HMAC_KEY` | from step 1 |
| `FRONTEND_URL` | `http://localhost:3000` for now; replaced in step 5 |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the first admin account |
| `SEED_DEFAULT_PASSWORD` | from step 1 |

   `JWT_EXPIRY_MINUTES` (120), `ADMIN_NAME` and `SEED_ENABLED` (false) already have values in
   `render.yaml`. Do not add `PORT`: Render sets it, and the API reads it.
4. **Apply**. The first cloud build downloads Maven and every dependency, so it takes several
   minutes. Follow it in the service's **Logs** tab.
5. When the log shows `Started MediChannelApplication`, open
   `https://<service>.onrender.com/actuator/health`. Expected: `{"status":"UP"}` (this includes the
   database check).
6. Optional demo data: set `SEED_ENABLED` to `true` under **Environment** and save. Render
   restarts the service and the seeders create the demo accounts. Seeding is safe to leave on;
   it never creates the same data twice.

---

## 4. Vercel (Next.js frontend)

1. Sign in at https://vercel.com with GitHub. **Add New → Project** → import the repository.
2. **Root Directory**: `frontend`. The framework is detected as Next.js.
3. **Environment Variables**:

| Variable | Value |
|---|---|
| `API_BASE_URL` | `https://<service>.onrender.com` (no trailing slash) |
| `NEXT_PUBLIC_WS_URL` | `wss://<service>.onrender.com/ws` |
| `JWT_SECRET` | the same value as on Render |

4. **Deploy**. The site URL looks like `https://<project>.vercel.app`.

---

## 5. Connect the two

1. On Render → **Environment** → set `FRONTEND_URL` to the Vercel URL exactly, for example
   `https://<project>.vercel.app` (no trailing slash). It is the only origin allowed by CORS and
   by the WebSocket endpoint.
2. Save. Render restarts the API.
3. Open the Vercel URL and log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

---

## 6. Redeploying

- Render and Vercel both redeploy automatically when `main` changes (merge `develop` into `main`
  with a PR).
- Changing an environment variable restarts the service. On Vercel, also redeploy so the new
  value is used.

---

## 7. Things to know about free plans

- **Render sleeps after 15 minutes without traffic.** The next request wakes it, which takes about
  a minute. Open the API's `/actuator/health` a few minutes before a demo.
- Render's free service has 512 MB of memory and a small CPU share, so start-up is slower than on
  a PC. The Dockerfile tunes the JVM for this.
- Neon also pauses an idle database. The first query after a pause takes a few seconds longer.

---

## 8. Troubleshooting

| Problem | Where to look / fix |
|---|---|
| Build fails on Render | Service → **Logs** (build output). The same command must work locally: `cd backend; .\mvnw.cmd -B -DskipTests clean package`. |
| Start-up fails with `JWT_SECRET` / `APP_ENC_KEY` errors | The value is missing, too short, or not base64 of 32 bytes. The log names the variable but never prints its value. |
| Health check fails, log mentions the database | Check `DB_URL` starts with `jdbc:postgresql://`, ends with `?sslmode=require`, and uses the host without `-pooler`. |
| Login works but every API call returns 401 | `JWT_SECRET` differs between Render and Vercel. |
| Browser console shows a CORS or WebSocket origin error | `FRONTEND_URL` on Render must equal the Vercel URL exactly. |
| Pages load but data does not | `API_BASE_URL` on Vercel is wrong, or the API is still waking up (wait a minute and reload). |
