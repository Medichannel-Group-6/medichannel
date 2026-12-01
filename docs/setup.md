# Setup and run guide — MediChannel

This guide takes a team member from an empty Windows PC to the full stack running locally:
PostgreSQL → Spring Boot API → Next.js frontend. When you're done, http://localhost:3000/hello
shows **"Hello, world!"** with the backend status **UP**.

All commands are for **PowerShell**, run from the repository root unless a step says otherwise.
Nobody installs Docker. The only Dockerfile is built by Render in the cloud.

---

## 1. Install the prerequisites

| Tool | Version | Download | Check |
|---|---|---|---|
| Git | any recent | https://git-scm.com/download/win | `git --version` |
| Node.js | 20.9 or newer (22 LTS recommended) | https://nodejs.org | `node -v` |
| JDK | **21 or newer** (Temurin 21 recommended) | https://adoptium.net | `java -version` |
| PostgreSQL | 16 or newer, with pgAdmin and psql | https://www.postgresql.org/download/windows/ | `psql --version` |

Notes:
- **JDK:** during the Temurin install, enable **"Set JAVA_HOME variable"** and **"Add to PATH"**.
  If `java -version` still shows `1.8`, an old Java 8 is earlier on your PATH (see
  [Troubleshooting](#9-troubleshooting)). Maven isn't needed: the project ships the Maven
  wrapper (`mvnw.cmd`).
- **PostgreSQL:** remember the password you give the `postgres` superuser during install. You
  need it once, in step 3. The installer doesn't add `psql` to PATH, so either add
  `C:\Program Files\PostgreSQL\<version>\bin` to PATH or call it with its full path, as shown below.

---

## 2. Clone the repository and set your identity

```powershell
git clone https://github.com/Medichannel-Group-6/medichannel.git
cd medichannel
git config user.name  "Your Name"
git config user.email "the-email-linked-to-your-github-account"
git checkout develop
```

Then:
- Put the **`PROJECT_KNOWLEDGE.md`** file that member1 shared into the repo root.
- Optional: create **`CLAUDE.md`** in the repo root containing the single line
  `Read PROJECT_KNOWLEDGE.md before every task.`

Both files are gitignored. `git status` must **not** list them.

See [git-workflow.md](git-workflow.md) for the branch and PR rules.

---

## 3. Create the local databases (once)

This creates a `medichannel` login role and two databases, `medichannel` for the app and
`medichannel_test` for tests. Choose a local password for the `medichannel` role. It's only for
your PC; you'll put the same value in `backend/.env` in step 4.

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -h localhost -U postgres -v db_password='choose-a-local-password' -f database/create-local-databases.sql
```

- Change `16` to your installed version (for example `18`).
- psql asks for the **postgres** superuser password from the install.
- Expected output: `CREATE ROLE`, `ALTER ROLE`, `CREATE DATABASE`, `CREATE DATABASE`.
- Running it again is safe: it only updates the role's password and skips anything that already exists.

Check that it worked:

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -h localhost -U medichannel -d medichannel -c "select current_user, current_database();"
```

---

## 4. Create the environment files

Real values live only in these local files, which are gitignored. **Never commit them.** The
`.env.example` files list the names only.

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

### 4.1 Generate random secrets

Run each command and paste its output into the matching line:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```
→ `JWT_SECRET`. Use the **same value** in `backend/.env` and `frontend/.env.local`.

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
→ `APP_ENC_KEY`. Run it again for `APP_HMAC_KEY`; the two keys must be **different**.

### 4.2 `backend/.env`

| Name | Local value |
|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/medichannel` |
| `DB_USERNAME` | `medichannel` |
| `DB_PASSWORD` | the password you chose in step 3 |
| `JWT_SECRET` | generated (48 random bytes, base64url) |
| `JWT_EXPIRY_MINUTES` | `120` |
| `APP_ENC_KEY` | generated (32 random bytes, base64) |
| `APP_HMAC_KEY` | generated, different from `APP_ENC_KEY` |
| `FRONTEND_URL` | `http://localhost:3000` |
| `ADMIN_EMAIL` | for example `admin@lankacare.local` |
| `ADMIN_PASSWORD` | 8+ characters with a letter, a digit and a symbol (BR-10) |
| `ADMIN_NAME` | `System Administrator` |
| `SEED_ENABLED` | `false` for now (`true` once the seeders exist) |
| `SEED_DEFAULT_PASSWORD` | 8+ characters with a letter, a digit and a symbol (BR-10) |
| `PORT` | `8080` |
| `TEST_DB_URL` | `jdbc:postgresql://localhost:5432/medichannel_test` |
| `TEST_DB_USERNAME` | `medichannel` |
| `TEST_DB_PASSWORD` | same as `DB_PASSWORD` |

Write each line as `NAME=value`, with no quotes and no spaces around `=`.

### 4.3 `frontend/.env.local`

| Name | Local value |
|---|---|
| `API_BASE_URL` | `http://localhost:8080` |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:8080/ws` |
| `JWT_SECRET` | the same value as in `backend/.env` |

---

## 5. Run the backend (Spring Boot API)

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

- The first run downloads Maven and all dependencies, which takes a few minutes.
- It's ready when the log shows `Started MediChannelApplication in … seconds`.
- Leave this terminal open. Press **Ctrl+C** to stop the API.

Check it from a second terminal:

```powershell
curl.exe http://localhost:8080/actuator/health
```

Expected: `{"status":"UP"}`. This includes the database check, so UP means PostgreSQL is reachable too.

> The log prints `Using generated security password: …`. That's expected until the JWT
> security config is added (M1-09). Ignore it.

---

## 6. Run the frontend (Next.js)

In a **second** terminal:

```powershell
cd frontend
npm install
npm run dev
```

- `npm install` is needed only the first time and after someone changes `package.json`.
- Open **http://localhost:3000/hello**. You should see **"Hello, world!"** and a green dot with
  **Spring Boot API + PostgreSQL: UP**.
- If the backend isn't running, the page shows a red dot with **DOWN — Backend is not reachable**.
- Press **Ctrl+C** to stop the frontend.

---

## 7. Daily start-up (after the first setup)

1. **Make sure PostgreSQL is running.** It runs as a Windows service and normally starts with Windows.
2. **Get the latest code:** `git checkout develop; git pull`
3. **Start the backend:** in terminal 1, `cd backend; .\mvnw.cmd spring-boot:run`
4. **Start the frontend:** in terminal 2, `cd frontend; npm install; npm run dev`
5. **Open** http://localhost:3000

If someone added new variable names to an `.env.example`, add them to your own `.env` or
`.env.local` too.

---

## 8. Checks to run before every commit

Every commit must pass these (rule 4 in `PROJECT_KNOWLEDGE.md`).

**Backend:**

```powershell
cd backend
.\mvnw.cmd -q -DskipTests package
.\mvnw.cmd -q test
```

The tests use the `medichannel_test` database and generate random keys at runtime, so no key is
stored in a file.

**Frontend:**

```powershell
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

---

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| `java -version` shows `1.8`, or the build fails with `release version 21 not supported` | Point this terminal at JDK 21: `$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21…"; $env:Path = "$env:JAVA_HOME\bin;$env:Path"` (use your actual folder). To fix it permanently, edit the system environment variables: set `JAVA_HOME` and move `%JAVA_HOME%\bin` above any Java 8 entries in `Path`. |
| `password authentication failed for user "medichannel"` | `DB_PASSWORD` in `backend/.env` doesn't match the role's password. Rerun step 3 with the password from your `.env`. |
| `database "medichannel" does not exist` | Step 3 wasn't run, or it failed. Run it again. |
| `Connection refused` to `localhost:5432` | The PostgreSQL service isn't running. Open **Services** (`services.msc`) and start `postgresql-x64-<version>`. |
| Start-up fails with an error mentioning `DB_URL` or `DataSource` | `backend/.env` is missing, or you started the API from the wrong folder. Spring reads `.env` from the current folder, so run it from inside `backend/`. |
| `Port 8080 was already in use` | Another API instance is still running. Stop it with Ctrl+C, or find it with `netstat -ano \| findstr :8080`. |
| Next.js starts on port 3001 instead of 3000 | Port 3000 is in use. Stop the other app. `FRONTEND_URL` (CORS) expects 3000. |
| `/hello` shows **DOWN** while the backend is running | Check `API_BASE_URL=http://localhost:8080` in `frontend/.env.local`, then restart `npm run dev`. Next.js reads env files only at start-up. |
| `mvnw.cmd` is not recognized | Run it from inside `backend/`, and type the leading `.\` (PowerShell doesn't run programs from the current folder without it). |
| `npm install` fails with `ECONNRESET` | A network hiccup. Run `npm install` again. |
