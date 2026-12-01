# MediChannel — Lanka Care Hospital

MediChannel lets patients book a doctor for a physical visit or an online consultation,
follow the queue live, and chat with the doctor in a secure real-time room. Hospital staff
manage doctors, sessions, reception, payments, notices, feedback and reports. Admins manage
staff accounts and read the audit log. Personal and medical data is encrypted, every business
rule is checked on the server, and live updates are delivered over STOMP WebSockets.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router, TypeScript, Tailwind CSS) — hosted on Vercel |
| Backend | Spring Boot 3 (Java 21, REST + STOMP WebSockets) — hosted on Render |
| Database | PostgreSQL 16 — Neon in production |

## Setup and running locally

Full step-by-step guide: **[docs/setup.md](docs/setup.md)**. Branch and PR rules: **[docs/git-workflow.md](docs/git-workflow.md)**.

Quick start, once the prerequisites are installed (Node.js 20.9+, JDK 21+, PostgreSQL 16+):

```powershell
# 1. Create the local databases (once). psql asks for your postgres password.
psql -h localhost -U postgres -v db_password='choose-a-local-password' -f database/create-local-databases.sql

# 2. Create the env files, then fill them in (see docs/setup.md, section 4).
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local

# 3. Backend, terminal 1: http://localhost:8080/actuator/health should return {"status":"UP"}
cd backend; .\mvnw.cmd spring-boot:run

# 4. Frontend, terminal 2: open http://localhost:3000/hello
cd frontend; npm install; npm run dev
```

## Team

| Member | Name | Student ID | Area |
|---|---|---|---|
| member1 (Leader) | _TBD_ | _TBD_ | Platform, security, auth, admin, deployment |
| member2 | _TBD_ | _TBD_ | Catalogue, scheduling, notices, caching |
| member3 | _TBD_ | _TBD_ | Booking, patients, reception, feedback, reports |
| member4 | _TBD_ | _TBD_ | Real-time, doctor flow, consultation, notifications |
