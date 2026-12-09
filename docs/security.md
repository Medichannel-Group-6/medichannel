# Security design — MediChannel

MediChannel stores personal and medical data, so every layer assumes the layer in front of it can
be bypassed. The browser is never trusted, the Next.js app only forwards requests, and Spring Boot
checks every rule itself. The database adds constraints and an append-only audit log underneath.

## Accounts and passwords

| Topic | How it works |
|---|---|
| Password storage | BCrypt with cost 12. Passwords are never logged or returned. |
| Password rule (BR-10) | At least 8 characters with a letter, a digit and a symbol, at most 72 bytes (the BCrypt limit). Checked by `@StrongPassword` on requests and `PasswordPolicy` in services, and again in the browser for quick feedback. |
| Sign-up | Only patients sign themselves up, and always get the `CUSTOMER` role. The role is never read from the request. |
| Staff accounts | Admins create `DOCTOR` and `MANAGER` accounts. The server generates a random temporary password, shows it once to the admin and sets `must_change_password`. |
| Temporary passwords | While `must_change_password` is set, every API call except `GET /api/auth/me` and `POST /api/auth/change-password` returns `403 PASSWORD_CHANGE_REQUIRED`, and `proxy.ts` sends every page to `/change-password`. After the change the user signs in again to get a clean token. |
| Lockout | Five wrong passwords in a row lock the account for 15 minutes. While locked, the response is the same `401 INVALID_CREDENTIALS` with one general message, so an attacker cannot tell a wrong email, a wrong password and a locked account apart. |
| Deactivation | Admins deactivate accounts instead of deleting them. A deactivated user gets `403 ACCOUNT_INACTIVE` on the next request, even with a valid token. Admins cannot deactivate or reset their own account. |

## Tokens and sessions

- Spring issues an HS256 JWT (jjwt) with `sub` = user id, `role`, `mcp` (must change password),
  `iat` and `exp` (`JWT_EXPIRY_MINUTES`, default 120). The key is the UTF-8 bytes of `JWT_SECRET`
  (at least 48 characters), shared with the Next.js app.
- The token lives only in the `mc_session` cookie: `httpOnly` (JavaScript cannot read it),
  `secure` in production (HTTPS only), `sameSite=lax`, `path=/`, expiring with the token. The
  Next.js login route is the only code that sets it.
- The browser never calls Spring directly. `/api/proxy/[...path]` reads the cookie on the server
  and adds `Authorization: Bearer <token>`. If Spring answers 401, the proxy clears the cookie.
- On every request `JwtAuthFilter` verifies the signature and expiry, then loads the user from the
  database. Role, active flag and must-change-password come from the database, not the token, so
  a deactivation or role change applies on the very next request.
- A bad, expired or WebSocket-only token is treated as no token at all; the response never says
  why it failed.
- The server is stateless (`SessionCreationPolicy.STATELESS`). CSRF protection is off because no
  endpoint uses cookie authentication: the cookie is only read by the Next.js server, and
  `sameSite=lax` stops cross-site form posts from carrying it.

## WebSocket authentication

- Before connecting, the browser asks `POST /api/auth/ws-ticket` for a ticket: a JWT with
  `typ=ws` that expires after 60 seconds. It is sent in the STOMP `CONNECT` frame, never in the URL.
- `StompAuthChannelInterceptor` accepts only `typ=ws` tickets on `CONNECT`, and the REST filter
  rejects them, so a leaked ticket is useless for the REST API and expires within a minute.
- Every `SUBSCRIBE` is checked: queue topics only for the session's doctor, managers and patients
  with an active appointment in it; consultation topics only for that patient and doctor; personal
  notification queues only for their owner. Details in [realtime.md](realtime.md).

## Authorisation

Two layers, both on the server:

1. **Role**: `SecurityConfig` maps `/api/patient/**` to `CUSTOMER`, `/api/doctor/**` to `DOCTOR`,
   `/api/manager/**` to `MANAGER` and `/api/admin/**` to `ADMIN`. Admin controllers also carry
   `@PreAuthorize("hasRole('ADMIN')")`.
2. **Ownership**: services check that the caller owns the record — a patient their appointment, a
   doctor their session or consultation. Changing an id in the URL does not reach another person's
   data.

The frontend `proxy.ts` repeats the role check for pages only to give a clean redirect. It is not
relied on for security.

## Encryption at rest

| Data | Protection |
|---|---|
| Email, patient name, NIC, date of birth, phone, address | AES-256-GCM |
| Appointment reason, diagnosis, advice, prescription, chat messages | AES-256-GCM |
| Email and NIC lookups | HMAC-SHA256 of the normalised value in `_hash` columns |

- `AesGcmEncryptor` uses a 256-bit key from `APP_ENC_KEY`, a fresh random 12-byte IV for every
  value and a 128-bit authentication tag. A changed ciphertext fails to decrypt instead of
  returning wrong data.
- JPA converters (`EncryptedStringConverter`, `EncryptedLocalDateConverter`) encrypt on save and
  decrypt on load, so services work with plain values and nothing is stored in clear text by
  mistake.
- Because each value has its own IV, the same email encrypts differently each time.
  `HmacService` (key `APP_HMAC_KEY`, separate from the encryption key) produces a stable hash for
  unique constraints and searches: lower-case trimmed email, upper-case NIC.
- Keys come from environment variables only. `.env` files are git-ignored; `.env.example` lists
  names without values.

## Privacy rules

- Medical data (reason, diagnosis, advice, prescription, chat) never appears in a DTO returned to a
  manager or admin, in a notification or in the audit log.
- Every read of a consultation by its patient or doctor is recorded as `CONSULTATION_OPENED`.
- Notifications carry only times, numbers and status changes.
- Logs and error responses contain no personal data, tokens, passwords or stack traces.
  `GlobalExceptionHandler` turns every unexpected error into a generic `500 INTERNAL_ERROR`.
- Personal API responses send `Cache-Control: no-store`, so browsers and proxies do not keep them.

## Audit log

- `AuditService.record(action, actorId, actorRole, targetType, targetId, details)` writes in its own
  transaction (`REQUIRES_NEW`), so an audit entry survives even if the main action rolls back, for
  example a failed sign-in.
- The IP address is the first `X-Forwarded-For` value (Render and Vercel sit in front of the API),
  otherwise the socket address.
- Recorded actions: `LOGIN_SUCCESS`, `LOGIN_FAILED`, `ACCOUNT_LOCKED`, `PASSWORD_CHANGED`,
  `USER_REGISTERED`, `USER_CREATED`, `USER_ACTIVATED`, `USER_DEACTIVATED`, `PASSWORD_RESET`,
  `SESSION_CANCELLED`, `CONSULTATION_OPENED`.
- The table is append-only: the trigger `audit_logs_no_change` raises an error on any `UPDATE` or
  `DELETE`, and the API has no endpoint to change entries. Admins read it at `/admin/audit-logs`.
- `details` is limited to 255 characters and never holds personal or medical data.

## Input validation and injection

- Every request body is a Java record with Bean Validation annotations; errors come back as
  `400 VALIDATION_FAILED` with a message per field.
- All SQL goes through JPA, JPQL or Spring Data with named parameters. No SQL is built from
  strings.
- React renders user text as text. The app never uses `dangerouslySetInnerHTML`.
- After sign-in, `?next=` is only followed when it is a same-site path inside the user's own area
  or a public page, so a crafted link cannot send users to another site.

## Transport and browser

- HTTPS everywhere in production: Vercel and Render terminate TLS; the WebSocket uses `wss://`;
  Neon requires `sslmode=require`.
- CORS and the WebSocket allowed origin are limited to `FRONTEND_URL`.
- `poweredByHeader` is off in Next.js, and Spring never includes stack traces or exception messages
  in error pages.

## Secrets checklist

| Secret | Where it lives |
|---|---|
| `JWT_SECRET` | Render and Vercel (same value) |
| `APP_ENC_KEY`, `APP_HMAC_KEY` | Render only. Losing `APP_ENC_KEY` makes encrypted data unreadable, so keep a copy in a password manager. |
| `DB_PASSWORD` | Render only |
| `ADMIN_PASSWORD`, `SEED_DEFAULT_PASSWORD` | Render only; must meet the password rule |

None of these are committed. Rotating `JWT_SECRET` signs everyone out; rotating `APP_ENC_KEY`
requires re-encrypting existing data.
