# Architecture — MediChannel

## Overview

```mermaid
flowchart LR
    B[Browser]
    subgraph Vercel
        N[Next.js app<br/>pages, proxy.ts,<br/>/api/auth/*, /api/proxy/*]
    end
    subgraph Render
        S[Spring Boot API<br/>REST /api/** + STOMP /ws]
    end
    subgraph Neon
        D[(PostgreSQL)]
    end
    B -- HTTPS --> N
    N -- "HTTPS + Bearer token" --> S
    B -- "wss + 60 s ticket" --> S
    S -- TLS --> D
```

| Part | Technology | Responsibility |
|---|---|---|
| Frontend | Next.js (App Router, TypeScript, Tailwind CSS) | Pages for each role, the session cookie, forwarding API calls |
| Backend | Spring Boot 3, Java 21 | Business rules, security, encryption, WebSocket messaging |
| Database | PostgreSQL 16 | Data and the last line of rule checking (constraints, unique indexes, audit trigger) |

The browser never calls the REST API directly and never sees the session token.

## Request flows

### Signing in

1. The login form posts to the Next.js route `/api/auth/login`.
2. The route calls Spring `POST /api/auth/login`, which checks the password (BCrypt), the lockout
   and the account status, and returns a JWT.
3. The route stores the JWT in the `mc_session` cookie (`httpOnly`, `secure` in production,
   `sameSite=lax`) and returns only the user to the browser.

### Calling the API

```mermaid
sequenceDiagram
    participant B as Browser
    participant P as Next.js /api/proxy/[...path]
    participant S as Spring Boot
    B->>P: GET /api/proxy/admin/users?page=0
    P->>P: read mc_session cookie
    P->>S: GET /api/admin/users?page=0<br/>Authorization: Bearer <token>
    S->>S: JwtAuthFilter, role check, service rules
    S-->>P: 200 JSON (Cache-Control copied)
    P-->>B: 200 JSON
```

- Client components call `api.get/post/put/patch/del` from `lib/api.ts`, which goes to
  `/api/proxy/...`. Errors come back as `ApiError` with the backend's `code`, `message` and
  `fieldErrors`. A 401 sends the user to `/login`; `PASSWORD_CHANGE_REQUIRED` sends them to
  `/change-password`.
- Server components call `serverApi()` from `lib/server-api.ts`, which adds the cookie token
  itself. Public pages use `next: { revalidate: 60 }`.

### Page protection

`frontend/proxy.ts` (the Next.js 16 name for middleware) runs before every page in a role area. It
verifies the cookie JWT with `jose` and the shared `JWT_SECRET`:

| Situation | Result |
|---|---|
| No or invalid cookie in `/patient`, `/doctor`, `/manager`, `/admin` or `/change-password` | Redirect to `/login?next=<path>` |
| Token says the password must be changed | Redirect to `/change-password` |
| Wrong role for the area | Redirect to `/` |
| Signed in and opening `/login` or `/register` | Redirect to the user's home page |

This only keeps people away from pages they cannot use. Spring checks the role and the ownership of
every record again on every API call.

### Live updates

The browser opens a STOMP connection straight to Spring at `NEXT_PUBLIC_WS_URL`. Before each
connect it asks `/api/auth/ws-ticket` for a 60-second ticket and sends it in the `CONNECT` frame.
`StompAuthChannelInterceptor` checks the ticket and every subscription. Topics and message shapes
are described in [realtime.md](realtime.md).

## Backend structure

Package `lk.lankacare.medichannel`:

| Package | Contents |
|---|---|
| `config` | Clock (Asia/Colombo), cache, WebSocket and Cache-Control configuration, first-admin bootstrap |
| `security` | JWT service and filter, `SecurityConfig`, `CurrentUser`, password policy, 401/403 handlers |
| `crypto` | AES-GCM encryptor, JPA converters for encrypted columns, HMAC service |
| `common` | `ApiException` family, `GlobalExceptionHandler`, `ErrorResponse`, `PageResponse`, utilities |
| `entity`, `entity.enums` | JPA entities and status enums. Rule helpers live on the entities: `Session.isBookingOpen`, `Session.estimatedTimeFor`, `AppointmentStatus.canTransitionTo` |
| `repository` | Spring Data repositories. Queries are JPQL with named parameters, never string-built SQL |
| `dto.<area>` | Request and response records per area. Manager and admin DTOs have no medical fields |
| `service` | Business rules, ownership checks and transactions |
| `controller` | REST controllers. Thin: validate input, call one service method |
| `websocket` | STOMP interceptor, live broadcaster, chat controller, presence tracking |
| `event` | Domain events published by services |
| `seed` | Demo data runners, enabled by `SEED_ENABLED=true` |

Layering is one way: controller → service → repository. Controllers never use repositories
directly, and entities never leave the service layer (they are mapped to DTOs).

### Domain events

Services publish events such as `AppointmentBookedEvent`, `SessionDelayedEvent`,
`SessionCancelledEvent`, `QueueAdvancedEvent` and `ConsultationStartedEvent`. Listeners run with
`@TransactionalEventListener(phase = AFTER_COMMIT)`, so a WebSocket message or notification is only
sent once the change is saved. The booking code does not need to know about WebSockets.

### Concurrency

Booking locks the session row (`SessionRepository.findByIdForUpdate`, `SELECT ... FOR UPDATE`)
before issuing the next appointment number, so two patients booking at the same moment get
different numbers (BR-03). The unique constraint on `(session_id, appointment_number)` and the
check on `last_issued_number` are the safety net.

### Caching and HTTP headers

- Caffeine caches `specialisations`, `publicDoctors` and `publicDoctor` (10 minutes, at most 500
  entries). Every change to a specialisation or doctor clears them.
- `CacheControlFilter` sends `public, max-age=60` for the public specialisation and doctor
  endpoints and `no-store` for every other `/api/**` response, so personal data is never cached by
  a browser or proxy.
- Responses over 1 KB are gzip-compressed.

## Frontend structure

| Folder | Contents |
|---|---|
| `app/(public)` | Home, doctor search and profile, session detail, notices, about, login, register |
| `app/patient`, `app/doctor`, `app/manager`, `app/admin` | Role areas, each with a `DashboardShell` layout |
| `app/change-password` | Required after a temporary password, available to every signed-in user |
| `app/api/auth/*` | Login, logout, current user and WebSocket ticket route handlers |
| `app/api/proxy/[...path]` | Forwards browser API calls to Spring with the token |
| `components/ui` | Shared UI kit: buttons, inputs, form fields, tables, modals, loading/error/empty states |
| `components/<area>` | Feature components (auth, admin, catalogue, session, consultation, live, …) |
| `hooks` | `useCurrentUser` and the live STOMP hooks |
| `lib` | API helpers, session token check, formatting (Asia/Colombo, LKR), navigation, shared types |

Every data view has a loading, error and empty state; every form shows its errors under each
field; user text is rendered as text (no `dangerouslySetInnerHTML`).

## Time and money

- `ClockConfig` provides a `Clock` for Asia/Colombo. Services take the time from it, which keeps
  rules such as "booking closes 60 minutes before a physical session" testable.
- Money is `BigDecimal` in Java, `NUMERIC(10,2)` in SQL and formatted as `Rs. 2,500.00` in the UI.
