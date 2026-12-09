# Database design — MediChannel

PostgreSQL 16 locally, Neon in production. The schema lives in
[`backend/src/main/resources/schema.sql`](../backend/src/main/resources/schema.sql). Spring runs it on
every start (`spring.sql.init.mode=always`); every statement uses `IF NOT EXISTS`, so it is safe to
re-run. Hibernate only validates the mapping (`ddl-auto=validate`) and never changes tables.

## Conventions

- Every table has `id BIGSERIAL PRIMARY KEY` and `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- Columns ending in `_enc` hold AES-256-GCM ciphertext (`base64(IV || ciphertext || tag)`).
- Columns ending in `_hash` hold the HMAC-SHA256 hex of a normalised value (lower-case trimmed
  email, upper-case NIC). They make encrypted values unique and searchable without decrypting.
- Money is `NUMERIC(10,2)` in LKR. Times are `TIMESTAMPTZ`; the application uses Asia/Colombo.
- Records with history are never deleted (BR-11). They change status (`active`, `CANCELLED`,
  `ARCHIVED`, `DELETED`) instead.
- Constraint names are stable: `GlobalExceptionHandler` maps them to error codes such as
  `EMAIL_TAKEN`, `NIC_TAKEN` and `SLMC_TAKEN`.

## Entity–relationship diagram

```mermaid
erDiagram
    users ||--o| patients : "has profile (customers)"
    users ||--o| doctors : "has profile (doctors)"
    users ||--o{ appointments : "booked by"
    users ||--o{ chat_messages : sends
    users ||--o{ notifications : receives
    users ||--o{ notices : creates
    users ||--o{ feedback : moderates
    users |o--o{ audit_logs : "acts in"

    specialisations ||--o{ doctors : groups
    doctors ||--o{ sessions : runs
    rooms |o--o{ sessions : "hosts (physical only)"

    sessions ||--o{ appointments : contains
    patients ||--o{ appointments : books
    appointments ||--o| consultations : "opens"
    doctors ||--o{ consultations : treats
    patients ||--o{ consultations : attends
    consultations ||--o{ chat_messages : contains

    appointments ||--o| feedback : "rated by"
    doctors ||--o{ feedback : receives
    patients ||--o{ feedback : gives

    sessions |o--o{ notifications : about
    appointments |o--o{ notifications : about

    users {
        bigint id PK
        text email_enc
        varchar email_hash UK
        varchar password_hash
        varchar role "CUSTOMER DOCTOR MANAGER ADMIN"
        varchar display_name
        boolean active
        int failed_login_count
        timestamptz locked_until
        boolean must_change_password
        timestamptz last_login_at
    }
    patients {
        bigint id PK
        bigint user_id FK,UK "NULL for walk-ins"
        text full_name_enc
        text nic_enc
        varchar nic_hash UK
        text date_of_birth_enc
        varchar gender
        text phone_enc
        text address_enc
        boolean walk_in
    }
    specialisations {
        bigint id PK
        varchar name UK
        varchar description
        boolean active
    }
    rooms {
        bigint id PK
        varchar code UK
        varchar name
        varchar floor
        boolean active
    }
    doctors {
        bigint id PK
        bigint user_id FK,UK
        varchar full_name
        varchar slmc_reg_no UK
        bigint specialisation_id FK
        varchar qualifications
        numeric fee
        varchar bio
        boolean active
    }
    sessions {
        bigint id PK
        bigint doctor_id FK
        bigint room_id FK "NULL when ONLINE"
        date session_date
        time start_time
        time end_time
        varchar session_type "PHYSICAL ONLINE"
        int max_patients "1 to 60"
        int minutes_per_patient "5 to 30"
        numeric fee
        varchar status
        int delay_minutes
        int last_issued_number
        int now_serving_number
        varchar cancel_reason
        bigint version
    }
    appointments {
        bigint id PK
        bigint session_id FK
        bigint patient_id FK
        int appointment_number
        varchar booking_ref UK
        text reason_enc
        varchar status
        varchar payment_status "PENDING PAID"
        varchar payment_method "CASH CARD"
        numeric paid_amount
        bigint booked_by_user_id FK
    }
    consultations {
        bigint id PK
        bigint appointment_id FK,UK
        bigint doctor_id FK
        bigint patient_id FK
        varchar status "OPEN ENDED"
        text diagnosis_enc
        text advice_enc
        text prescription_enc
        timestamptz started_at
        timestamptz ended_at
    }
    chat_messages {
        bigint id PK
        bigint consultation_id FK
        bigint sender_user_id FK
        varchar sender_role
        text content_enc
        timestamptz sent_at
    }
    notifications {
        bigint id PK
        bigint user_id FK
        varchar type
        varchar title
        varchar message
        bigint session_id FK
        bigint appointment_id FK
        boolean is_read
    }
    feedback {
        bigint id PK
        bigint appointment_id FK,UK
        bigint patient_id FK
        bigint doctor_id FK
        smallint rating "1 to 5"
        varchar comment
        varchar status
        bigint moderated_by FK
    }
    notices {
        bigint id PK
        varchar title
        varchar body
        varchar status "DRAFT PUBLISHED ARCHIVED"
        timestamptz published_at
        bigint created_by FK
    }
    audit_logs {
        bigint id PK
        bigint actor_user_id FK
        varchar actor_role
        varchar action
        varchar target_type
        bigint target_id
        varchar ip_address
        varchar details
    }
```

## Tables

| Table | Purpose | Notes |
|---|---|---|
| `users` | Sign-in accounts for every role | Email encrypted; `email_hash` unique. Lockout after 5 failed sign-ins for 15 minutes. |
| `patients` | Patient personal data | All personal fields encrypted. `user_id` is NULL for walk-ins registered at reception. NIC unique through `nic_hash`. |
| `specialisations` | Medical specialisations | Name unique. Deactivated, never deleted. |
| `rooms` | Consultation rooms | Code unique. Used only by physical sessions. |
| `doctors` | Public doctor profile | One-to-one with a `DOCTOR` user. SLMC registration number unique. |
| `sessions` | A doctor's channelling session on one date | Holds the queue counters (`last_issued_number`, `now_serving_number`) and the delay. `version` is the optimistic-lock column. |
| `appointments` | One booked number in a session | `booking_ref` unique. Payment columns are filled at reception. |
| `consultations` | Opened when the doctor starts an appointment | One per appointment. Medical notes encrypted. Read-only after `ENDED`. |
| `chat_messages` | Chat for online consultations | Content encrypted. |
| `notifications` | In-app alerts | Never contain medical data. |
| `feedback` | One rating per completed appointment | Moderated by a manager. Public pages show `APPROVED` only. |
| `notices` | Hospital announcements | Archived, not deleted. |
| `audit_logs` | Security trail | Append-only (see below). Never holds personal or medical data. |

## Business rules enforced by the database

| Rule | Constraint |
|---|---|
| BR-01 Physical sessions need a room, online sessions have none | `ck_sessions_room_type` |
| BR-01 Session limits | `ck_sessions_max_patients` (1–60), `ck_sessions_minutes_per_patient` (5–30), `ck_sessions_times` (end after start), `ck_sessions_fee` |
| BR-03 Appointment numbers unique per session and never above the maximum | `uq_appointments_session_number`, `ck_sessions_last_issued`, `ck_appointments_number` |
| BR-04 One active booking per patient per session | Partial unique index `ux_appointments_active_patient` (`WHERE status <> 'CANCELLED'`) |
| BR-08 Valid status values | `ck_appointments_status`, `ck_sessions_status`, `ck_consultations_status` |
| BR-10 Unique email and NIC | `uq_users_email_hash`, `uq_patients_nic_hash` |
| Paid rows always have a method | `ck_appointments_payment`: `(payment_status = 'PAID') = (payment_method IS NOT NULL)` |
| One consultation and one rating per appointment | `uq_consultations_appointment`, `uq_feedback_appointment` |
| Audit log cannot be changed | Trigger `audit_logs_no_change` raises an error on any `UPDATE` or `DELETE` |

Rules that depend on time or on other rows (booking windows, overlaps, the 3-hour cancel window,
status transitions) are checked in the service layer. The database constraints are the safety net
if two requests race.

## Indexes

| Index | Used by |
|---|---|
| `ix_sessions_doctor_date`, `ix_sessions_room_date` | Overlap checks (BR-02) and the doctor schedule |
| `ix_sessions_date_status` | Public session search and today's dashboard |
| `ix_appointments_patient` | "My appointments" |
| `ix_appointments_session_status` | Queue, reception list, availability counts |
| `ix_chat_consultation_time` | Loading chat history in order |
| `ix_notifications_user_read` | Unread count and the notification list |
| `ix_audit_created`, `ix_audit_action` | Audit log search, newest first |
