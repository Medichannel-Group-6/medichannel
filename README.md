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

# 4. Frontend, terminal 2: open http://localhost:3000
cd frontend; npm install; npm run dev
```

## Documentation

| Document | What it covers |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Components, request flow, backend packages, events and caching |
| [docs/erd.md](docs/erd.md) | Database tables, relationships and constraints |
| [docs/api.md](docs/api.md) | REST endpoints, roles, pagination and error format |
| [docs/security.md](docs/security.md) | Authentication, authorisation, encryption, audit log and privacy rules |
| [docs/realtime.md](docs/realtime.md) | WebSocket topics, live queue, chat and notifications |
| [docs/deployment.md](docs/deployment.md) | Neon, Render and Vercel deployment |
| [docs/demo-script.md](docs/demo-script.md) | Step-by-step live demo |

## Roles

| Role | Signs up | Home page | Main tasks |
|---|---|---|---|
| Patient | Self sign-up at `/register` | `/patient` | Find doctors, book, cancel, live queue, online consultation, feedback |
| Doctor | Account created by an admin | `/doctor` | Run sessions, call patients, consultation notes and chat |
| Manager | Account created by an admin | `/manager` | Doctors, rooms, sessions, reception, walk-ins, payments, notices, reports |
| Admin | First admin from `ADMIN_EMAIL` at start-up | `/admin` | Staff accounts, password resets, audit log |

Staff accounts start with a temporary password and must change it at the first sign-in.
