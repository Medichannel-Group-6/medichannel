# REST API — MediChannel

Base path `/api`. JSON in and out. Times are ISO-8601 with the Asia/Colombo offset
(`2026-12-02T10:15:30+05:30`); dates are `yyyy-MM-dd`; session times are `HH:mm`. Money is a
decimal number in LKR.

The browser reaches these endpoints through the Next.js proxy: a call to
`/api/proxy/admin/users` is forwarded to `/api/admin/users` with the session token. See
[architecture.md](architecture.md#calling-the-api).

## Conventions

### Authentication

Send `Authorization: Bearer <jwt>`. The token comes from `POST /api/auth/login`.

| Path | Who may call it |
|---|---|
| `/api/auth/register`, `/api/auth/login`, `/api/public/**`, `/actuator/health`, `/ws/**` | Anyone |
| `/api/patient/**` | `CUSTOMER` |
| `/api/doctor/**` | `DOCTOR` |
| `/api/manager/**` | `MANAGER` |
| `/api/admin/**` | `ADMIN` |
| Everything else | Any signed-in user |

While a user still has a temporary password, every endpoint except `GET /api/auth/me` and
`POST /api/auth/change-password` returns `403 PASSWORD_CHANGE_REQUIRED`.

Role checks are only the first step. Services also check ownership: a patient only sees their own
appointments, a doctor only their own sessions and consultations.

### Pagination

List endpoints take `?page=0&size=20` (`page` is zero-based, `size` at most 100) and return:

```json
{ "content": [ ... ], "page": 0, "size": 20, "totalElements": 57, "totalPages": 3 }
```

### Errors

Every error has the same body:

```json
{
  "timestamp": "2026-12-02T10:15:30+05:30",
  "status": 409,
  "error": "Conflict",
  "code": "SESSION_FULL",
  "message": "No appointment numbers are left in this session.",
  "path": "/api/patient/appointments",
  "fieldErrors": [ { "field": "nic", "message": "Enter a valid NIC: 9 digits and V or X, or 12 digits." } ]
}
```

`message` is safe to show to users. Stack traces and internal details are never returned.

| Status | Codes |
|---|---|
| 400 | `VALIDATION_FAILED` (with `fieldErrors`), `BAD_REQUEST` |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` (one message for a wrong email, a wrong password and a locked account) |
| 403 | `FORBIDDEN`, `PASSWORD_CHANGE_REQUIRED`, `ACCOUNT_INACTIVE` |
| 404 | `NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `NIC_TAKEN`, `SLMC_TAKEN`, `NAME_TAKEN`, `DOCTOR_OVERLAP`, `ROOM_OVERLAP`, `SESSION_NOT_OPEN`, `BOOKING_CLOSED`, `SESSION_FULL`, `DUPLICATE_BOOKING`, `CANCEL_WINDOW_PASSED`, `CANCEL_NOT_ALLOWED`, `INVALID_STATUS_TRANSITION`, `FEEDBACK_EXISTS`, `FEEDBACK_NOT_ALLOWED`, `CONSULTATION_CLOSED`, `CANNOT_CHANGE_OWN_ACCOUNT`, `MAX_BELOW_ISSUED` |
| 500 | `INTERNAL_ERROR` (generic message) |

### Caching

`/api/public/specialisations` and `/api/public/doctors/**` send `Cache-Control: public, max-age=60`.
Every other `/api/**` response sends `no-store`.

## Authentication

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/auth/register` | `{fullName, nic, dateOfBirth, gender, phone, email, address, password}` | `201` `{id, role, displayName, mustChangePassword}` — always a `CUSTOMER` |
| POST | `/api/auth/login` | `{email, password}` | `200` `{token, expiresAt, user}` |
| GET | `/api/auth/me` | — | `{id, role, displayName, mustChangePassword}` |
| POST | `/api/auth/change-password` | `{currentPassword, newPassword}` | `204` |
| POST | `/api/auth/ws-ticket` | — | `{ticket, expiresInSeconds: 60}` |

Validation (BR-10): NIC `^([0-9]{9}[VvXx]|[0-9]{12})$`, phone `^07[0-9]{8}$`, password at least 8
characters with a letter, a digit and a symbol. Five wrong passwords lock the account for 15
minutes.

The Next.js app adds its own routes around these: `POST /api/auth/login` (sets the cookie),
`POST /api/auth/logout` (clears it), `GET /api/auth/me` and `POST /api/auth/ws-ticket`.

## Admin (`ADMIN`)

| Method | Path | Body / query | Response |
|---|---|---|---|
| GET | `/api/admin/users` | `?q=&role=&page=&size=` (`q` matches display name or exact email) | Page of `{id, email, role, displayName, active, locked, mustChangePassword, lastLoginAt, createdAt}` |
| POST | `/api/admin/users` | `{email, displayName, role: DOCTOR\|MANAGER}` | `201` `{user, temporaryPassword}` |
| PATCH | `/api/admin/users/{id}/status` | `{active}` | Updated user. `409 CANNOT_CHANGE_OWN_ACCOUNT` for your own account |
| POST | `/api/admin/users/{id}/reset-password` | — | `{temporaryPassword}`. Staff accounts only |
| GET | `/api/admin/audit-logs` | `?action=&from=&to=&page=&size=` | Page of `{id, actorUserId, actorRole, action, targetType, targetId, ipAddress, details, createdAt}`, newest first |
| GET | `/api/admin/dashboard` | — | `{usersByRole, activeCount, inactiveCount, lockedNow, loginsLast24h, failedLoginsLast24h}` |

The temporary password is shown once, never stored in plain text and never logged. The account must
change it at the next sign-in.

## Catalogue

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/api/public/specialisations` | Anyone | Active only. Cached |
| GET | `/api/public/doctors` | Anyone | `?name=&specialisationId=&date=&type=&page=` Cached |
| GET | `/api/public/doctors/{id}` | Anyone | Includes `averageRating` and `ratingCount` |
| GET, POST | `/api/manager/specialisations` | Manager | `NAME_TAKEN` on duplicates |
| PUT | `/api/manager/specialisations/{id}` | Manager | |
| PATCH | `/api/manager/specialisations/{id}/status` | Manager | `{active}` |
| GET, POST | `/api/manager/rooms` | Manager | |
| PUT | `/api/manager/rooms/{id}` | Manager | |
| PATCH | `/api/manager/rooms/{id}/status` | Manager | `{active}` |
| GET, POST | `/api/manager/doctors` | Manager | `SLMC_TAKEN` on duplicates |
| GET, PUT | `/api/manager/doctors/{id}` | Manager | |
| PATCH | `/api/manager/doctors/{id}/status` | Manager | `{active}` |
| GET | `/api/manager/doctor-accounts/unlinked` | Manager | `DOCTOR` accounts without a profile |

## Sessions

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/api/public/sessions` | Anyone | `?doctorId=&specialisationId=&date=&type=&page=` |
| GET | `/api/public/sessions/{id}` | Anyone | Adds `numbersLeft`, `activeCount`, `nextEstimatedTime`, `bookingOpen`, `bookingClosesAt`, `roomName`, `doctorName`, `specialisationName` |
| GET | `/api/manager/sessions` | Manager | `?date=&doctorId=&status=&page=` |
| GET | `/api/manager/sessions/{id}` | Manager | |
| POST | `/api/manager/sessions` | Manager | BR-01 field rules, BR-02 doctor and room overlap |
| PUT | `/api/manager/sessions/{id}` | Manager | Only while `SCHEDULED` or `OPEN`. `MAX_BELOW_ISSUED` if the new maximum is below numbers already issued |
| POST | `/api/manager/sessions/{id}/open` | Manager | `SCHEDULED` → `OPEN` |
| POST | `/api/manager/sessions/{id}/delay` | Manager | `{minutes: 5..240, reason}` |
| POST | `/api/manager/sessions/{id}/cancel` | Manager | `{reason}`. Active appointments become `CANCELLED` |
| GET | `/api/doctor/sessions` | Doctor | `?from=&to=`. Own sessions only |

`numbersLeft = maxPatients - lastIssuedNumber`. Cancelled numbers are never reused (BR-03).
Estimated time (BR-06) = start + (number − 1) × minutesPerPatient + delayMinutes.

## Notices

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/api/public/notices` | Anyone | Published only, newest first |
| GET, POST | `/api/manager/notices` | Manager | |
| PUT | `/api/manager/notices/{id}` | Manager | |
| PATCH | `/api/manager/notices/{id}/status` | Manager | `{status: DRAFT\|PUBLISHED\|ARCHIVED}` |

## Patient and appointments (`CUSTOMER`)

| Method | Path | Notes |
|---|---|---|
| GET, PUT | `/api/patient/profile` | Own profile only |
| POST | `/api/patient/appointments` | `{sessionId, reason}` → `201`. BR-03, BR-04, BR-05 |
| GET | `/api/patient/appointments` | `?scope=upcoming\|past&page=` |
| GET | `/api/patient/appointments/{id}` | Adds `estimatedTime`, `nowServing`, `patientsBefore`, `sessionStatus`, `consultationId`, `canCancel`, `canGiveFeedback` |
| POST | `/api/patient/appointments/{id}/cancel` | BR-07: own `BOOKED` + `PENDING` appointment, up to 3 hours before the start |
| POST | `/api/patient/appointments/{id}/feedback` | `{rating 1..5, comment}` → `201`. Completed appointments only, once |

## Reception (`MANAGER`)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/manager/reception/appointments` | `?date=&q=&sessionId=&page=` — `q` is a booking reference or NIC |
| POST | `/api/manager/reception/appointments/{id}/arrive` | `BOOKED` → `ARRIVED` (physical only) |
| POST | `/api/manager/reception/appointments/{id}/payment` | `{method: CASH\|CARD, amount}` |
| POST | `/api/manager/reception/patients/lookup` | `{nic}` |
| POST | `/api/manager/reception/walk-in` | `{sessionId, patientId?, newPatient?, reason?}`. Physical sessions that are `OPEN` or `IN_PROGRESS` and not yet over |

## Feedback and reports

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/api/public/doctors/{id}/feedback` | Anyone | `APPROVED` only |
| GET | `/api/manager/feedback` | Manager | `?status=&page=` |
| PATCH | `/api/manager/feedback/{id}/status` | Manager | `{status}` |
| GET | `/api/manager/dashboard/today` | Manager | Today's counts |
| GET | `/api/manager/reports/appointments-per-day` | Manager | `?from=&to=` |
| GET | `/api/manager/reports/summary` | Manager | `?from=&to=` → `{physicalCount, onlineCount, noShowRate, revenue, topDoctors, ratings}` |

## Doctor queue (`DOCTOR`, own sessions only)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/doctor/sessions/{id}/patients` | Queue rows. No medical fields |
| POST | `/api/doctor/sessions/{id}/start` | `OPEN` → `IN_PROGRESS`, only on the session date |
| POST | `/api/doctor/sessions/{id}/call-next` | Next `ARRIVED` (physical) or `BOOKED` (online) by number |
| POST | `/api/doctor/appointments/{id}/start` | Start a specific appointment |
| POST | `/api/doctor/appointments/{id}/complete` | |
| POST | `/api/doctor/appointments/{id}/no-show` | |
| POST | `/api/doctor/sessions/{id}/end` | Remaining `BOOKED`/`ARRIVED` → `NO_SHOW`, session `COMPLETED` |

Status changes follow `AppointmentStatus.canTransitionTo` (BR-08); anything else is
`409 INVALID_STATUS_TRANSITION`.

## Consultations

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/api/consultations/{id}` | The patient or the treating doctor | Audited as `CONSULTATION_OPENED` |
| GET | `/api/consultations/by-appointment/{appointmentId}` | Same | |
| GET | `/api/consultations/{id}/messages` | Same | `?page=`. Chat history, oldest first |
| PUT | `/api/doctor/consultations/{id}/notes` | Treating doctor | `{diagnosis, advice, prescription}`. `CONSULTATION_CLOSED` after it ends |
| POST | `/api/doctor/consultations/{id}/end` | Treating doctor | Consultation `ENDED`, appointment `COMPLETED` |

## Notifications (any signed-in user, own only)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/notifications` | `?unreadOnly=&page=` |
| GET | `/api/notifications/unread-count` | `{count}` |
| POST | `/api/notifications/{id}/read` | |
| POST | `/api/notifications/read-all` | |

## Health

`GET /actuator/health` → `{"status":"UP"}`. Details are never shown.

## WebSocket

STOMP over plain WebSocket at `/ws`. Topics, payloads and the ticket handshake are documented in
[realtime.md](realtime.md).
