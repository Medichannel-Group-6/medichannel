-- MediChannel schema (PostgreSQL). Run on every start by spring.sql.init; every statement is idempotent.
-- Encrypted columns end in _enc (base64 of IV || ciphertext || tag); _hash columns hold HMAC-SHA256 hex.
-- Constraint names are referenced by GlobalExceptionHandler, so do not rename them.

-- Accounts for every role. Email is encrypted, email_hash makes it searchable and unique (BR-10).
-- Lockout fields support 5 failed logins -> 15 min lock.
CREATE TABLE IF NOT EXISTS users (
    id                   BIGSERIAL    PRIMARY KEY,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    email_enc            TEXT         NOT NULL,
    email_hash           VARCHAR(64)  NOT NULL,
    password_hash        VARCHAR(100) NOT NULL,
    role                 VARCHAR(20)  NOT NULL,
    display_name         VARCHAR(120),
    active               BOOLEAN      NOT NULL DEFAULT TRUE,
    failed_login_count   INT          NOT NULL DEFAULT 0,
    locked_until         TIMESTAMPTZ,
    must_change_password BOOLEAN      NOT NULL DEFAULT FALSE,
    last_login_at        TIMESTAMPTZ,
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_users_email_hash UNIQUE (email_hash),
    CONSTRAINT ck_users_role CHECK (role IN ('CUSTOMER', 'DOCTOR', 'MANAGER', 'ADMIN')),
    CONSTRAINT ck_users_failed_login_count CHECK (failed_login_count >= 0)
);

-- Patient personal data, all encrypted. NIC unique through nic_hash (BR-10).
-- user_id is NULL for walk-in patients registered at reception.
CREATE TABLE IF NOT EXISTS patients (
    id                BIGSERIAL   PRIMARY KEY,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    user_id           BIGINT,
    full_name_enc     TEXT        NOT NULL,
    nic_enc           TEXT        NOT NULL,
    nic_hash          VARCHAR(64) NOT NULL,
    date_of_birth_enc TEXT        NOT NULL,
    gender            VARCHAR(10) NOT NULL,
    phone_enc         TEXT        NOT NULL,
    address_enc       TEXT        NOT NULL,
    walk_in           BOOLEAN     NOT NULL DEFAULT FALSE,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_patients_user UNIQUE (user_id),
    CONSTRAINT uq_patients_nic_hash UNIQUE (nic_hash),
    CONSTRAINT fk_patients_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT ck_patients_gender CHECK (gender IN ('MALE', 'FEMALE', 'OTHER'))
);

-- Doctor specialisations shown in the public search. Deactivated, never deleted (BR-11).
CREATE TABLE IF NOT EXISTS specialisations (
    id          BIGSERIAL    PRIMARY KEY,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    name        VARCHAR(80)  NOT NULL,
    description VARCHAR(255),
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_specialisations_name UNIQUE (name)
);

-- Consultation rooms for PHYSICAL sessions (BR-01, BR-02 room overlap).
CREATE TABLE IF NOT EXISTS rooms (
    id         BIGSERIAL   PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    code       VARCHAR(20) NOT NULL,
    name       VARCHAR(80) NOT NULL,
    floor      VARCHAR(20),
    active     BOOLEAN     NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_rooms_code UNIQUE (code)
);

-- Public doctor profile linked one-to-one to a DOCTOR account. SLMC number unique.
CREATE TABLE IF NOT EXISTS doctors (
    id                BIGSERIAL     PRIMARY KEY,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    user_id           BIGINT        NOT NULL,
    full_name         VARCHAR(120)  NOT NULL,
    slmc_reg_no       VARCHAR(20)   NOT NULL,
    specialisation_id BIGINT        NOT NULL,
    qualifications    VARCHAR(255)  NOT NULL,
    fee               NUMERIC(10,2) NOT NULL,
    bio               VARCHAR(1000),
    active            BOOLEAN       NOT NULL DEFAULT TRUE,
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT uq_doctors_user UNIQUE (user_id),
    CONSTRAINT uq_doctors_slmc UNIQUE (slmc_reg_no),
    CONSTRAINT fk_doctors_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_doctors_specialisation FOREIGN KEY (specialisation_id) REFERENCES specialisations (id),
    CONSTRAINT ck_doctors_fee CHECK (fee >= 0)
);

-- Channelling sessions. BR-01: field limits and PHYSICAL needs a room, ONLINE has none.
-- BR-03: last_issued_number never exceeds max_patients. BR-06: delay_minutes feeds estimated times.
-- version is the optimistic lock column.
CREATE TABLE IF NOT EXISTS sessions (
    id                  BIGSERIAL     PRIMARY KEY,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    doctor_id           BIGINT        NOT NULL,
    room_id             BIGINT,
    session_date        DATE          NOT NULL,
    start_time          TIME          NOT NULL,
    end_time            TIME          NOT NULL,
    session_type        VARCHAR(10)   NOT NULL,
    max_patients        INT           NOT NULL,
    minutes_per_patient INT           NOT NULL,
    fee                 NUMERIC(10,2) NOT NULL,
    status              VARCHAR(15)   NOT NULL,
    delay_minutes       INT           NOT NULL DEFAULT 0,
    last_issued_number  INT           NOT NULL DEFAULT 0,
    now_serving_number  INT           NOT NULL DEFAULT 0,
    cancel_reason       VARCHAR(255),
    version             BIGINT        NOT NULL DEFAULT 0,
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT fk_sessions_doctor FOREIGN KEY (doctor_id) REFERENCES doctors (id),
    CONSTRAINT fk_sessions_room FOREIGN KEY (room_id) REFERENCES rooms (id),
    CONSTRAINT ck_sessions_type CHECK (session_type IN ('PHYSICAL', 'ONLINE')),
    CONSTRAINT ck_sessions_max_patients CHECK (max_patients BETWEEN 1 AND 60),
    CONSTRAINT ck_sessions_minutes_per_patient CHECK (minutes_per_patient BETWEEN 5 AND 30),
    CONSTRAINT ck_sessions_fee CHECK (fee >= 0),
    CONSTRAINT ck_sessions_status CHECK (status IN ('SCHEDULED', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT ck_sessions_delay CHECK (delay_minutes >= 0),
    CONSTRAINT ck_sessions_times CHECK (end_time > start_time),
    CONSTRAINT ck_sessions_last_issued CHECK (last_issued_number BETWEEN 0 AND max_patients),
    CONSTRAINT ck_sessions_room_type CHECK ((session_type = 'PHYSICAL' AND room_id IS NOT NULL)
                                         OR (session_type = 'ONLINE' AND room_id IS NULL))
);

-- Bookings. BR-03: numbers unique per session. BR-04: one active booking per patient per session
-- (partial unique index below). BR-08: status values. Paid rows must carry a payment method.
CREATE TABLE IF NOT EXISTS appointments (
    id                 BIGSERIAL     PRIMARY KEY,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    session_id         BIGINT        NOT NULL,
    patient_id         BIGINT        NOT NULL,
    appointment_number INT           NOT NULL,
    booking_ref        VARCHAR(12)   NOT NULL,
    reason_enc         TEXT,
    status             VARCHAR(20)   NOT NULL,
    payment_status     VARCHAR(10)   NOT NULL DEFAULT 'PENDING',
    payment_method     VARCHAR(10),
    paid_amount        NUMERIC(10,2),
    paid_at            TIMESTAMPTZ,
    arrived_at         TIMESTAMPTZ,
    called_at          TIMESTAMPTZ,
    completed_at       TIMESTAMPTZ,
    cancelled_at       TIMESTAMPTZ,
    booked_by_user_id  BIGINT        NOT NULL,
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT uq_appointments_booking_ref UNIQUE (booking_ref),
    CONSTRAINT uq_appointments_session_number UNIQUE (session_id, appointment_number),
    CONSTRAINT fk_appointments_session FOREIGN KEY (session_id) REFERENCES sessions (id),
    CONSTRAINT fk_appointments_patient FOREIGN KEY (patient_id) REFERENCES patients (id),
    CONSTRAINT fk_appointments_booked_by FOREIGN KEY (booked_by_user_id) REFERENCES users (id),
    CONSTRAINT ck_appointments_number CHECK (appointment_number >= 1),
    CONSTRAINT ck_appointments_status CHECK (status IN ('BOOKED', 'ARRIVED', 'IN_CONSULTATION', 'COMPLETED', 'NO_SHOW', 'CANCELLED')),
    CONSTRAINT ck_appointments_payment_status CHECK (payment_status IN ('PENDING', 'PAID')),
    CONSTRAINT ck_appointments_payment_method CHECK (payment_method IN ('CASH', 'CARD')),
    CONSTRAINT ck_appointments_paid_amount CHECK (paid_amount >= 0),
    CONSTRAINT ck_appointments_payment CHECK ((payment_status = 'PAID') = (payment_method IS NOT NULL))
);

-- One consultation per appointment (BR-09). Medical notes are encrypted.
CREATE TABLE IF NOT EXISTS consultations (
    id               BIGSERIAL   PRIMARY KEY,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    appointment_id   BIGINT      NOT NULL,
    doctor_id        BIGINT      NOT NULL,
    patient_id       BIGINT      NOT NULL,
    status           VARCHAR(10) NOT NULL,
    diagnosis_enc    TEXT,
    advice_enc       TEXT,
    prescription_enc TEXT,
    started_at       TIMESTAMPTZ NOT NULL,
    ended_at         TIMESTAMPTZ,
    CONSTRAINT uq_consultations_appointment UNIQUE (appointment_id),
    CONSTRAINT fk_consultations_appointment FOREIGN KEY (appointment_id) REFERENCES appointments (id),
    CONSTRAINT fk_consultations_doctor FOREIGN KEY (doctor_id) REFERENCES doctors (id),
    CONSTRAINT fk_consultations_patient FOREIGN KEY (patient_id) REFERENCES patients (id),
    CONSTRAINT ck_consultations_status CHECK (status IN ('OPEN', 'ENDED'))
);

-- Encrypted chat for ONLINE consultations (BR-09).
CREATE TABLE IF NOT EXISTS chat_messages (
    id              BIGSERIAL   PRIMARY KEY,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    consultation_id BIGINT      NOT NULL,
    sender_user_id  BIGINT      NOT NULL,
    sender_role     VARCHAR(20) NOT NULL,
    content_enc     TEXT        NOT NULL,
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_chat_messages_consultation FOREIGN KEY (consultation_id) REFERENCES consultations (id),
    CONSTRAINT fk_chat_messages_sender FOREIGN KEY (sender_user_id) REFERENCES users (id)
);

-- In-app notifications. Never contain medical data.
CREATE TABLE IF NOT EXISTS notifications (
    id             BIGSERIAL    PRIMARY KEY,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    user_id        BIGINT       NOT NULL,
    type           VARCHAR(30)  NOT NULL,
    title          VARCHAR(100) NOT NULL,
    message        VARCHAR(255) NOT NULL,
    session_id     BIGINT,
    appointment_id BIGINT,
    is_read        BOOLEAN      NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_notifications_session FOREIGN KEY (session_id) REFERENCES sessions (id),
    CONSTRAINT fk_notifications_appointment FOREIGN KEY (appointment_id) REFERENCES appointments (id),
    CONSTRAINT ck_notifications_type CHECK (type IN ('CALLED', 'THREE_AWAY', 'SESSION_DELAYED', 'SESSION_CANCELLED', 'CONSULTATION_STARTED'))
);

-- One rating per appointment, moderated by a manager. Soft-deleted through status (BR-11).
CREATE TABLE IF NOT EXISTS feedback (
    id             BIGSERIAL     PRIMARY KEY,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
    appointment_id BIGINT        NOT NULL,
    patient_id     BIGINT        NOT NULL,
    doctor_id      BIGINT        NOT NULL,
    rating         SMALLINT      NOT NULL,
    comment        VARCHAR(1000),
    status         VARCHAR(10)   NOT NULL DEFAULT 'PENDING',
    moderated_at   TIMESTAMPTZ,
    moderated_by   BIGINT,
    CONSTRAINT uq_feedback_appointment UNIQUE (appointment_id),
    CONSTRAINT fk_feedback_appointment FOREIGN KEY (appointment_id) REFERENCES appointments (id),
    CONSTRAINT fk_feedback_patient FOREIGN KEY (patient_id) REFERENCES patients (id),
    CONSTRAINT fk_feedback_doctor FOREIGN KEY (doctor_id) REFERENCES doctors (id),
    CONSTRAINT fk_feedback_moderated_by FOREIGN KEY (moderated_by) REFERENCES users (id),
    CONSTRAINT ck_feedback_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT ck_feedback_status CHECK (status IN ('PENDING', 'APPROVED', 'HIDDEN', 'DELETED'))
);

-- Hospital notices. Archived instead of deleted (BR-11).
CREATE TABLE IF NOT EXISTS notices (
    id           BIGSERIAL     PRIMARY KEY,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    title        VARCHAR(150)  NOT NULL,
    body         VARCHAR(4000) NOT NULL,
    status       VARCHAR(10)   NOT NULL,
    published_at TIMESTAMPTZ,
    created_by   BIGINT        NOT NULL,
    updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT fk_notices_created_by FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT ck_notices_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'))
);

-- Security audit trail. Append-only (trigger below); never holds personal or medical data.
CREATE TABLE IF NOT EXISTS audit_logs (
    id            BIGSERIAL    PRIMARY KEY,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actor_user_id BIGINT,
    actor_role    VARCHAR(20),
    action        VARCHAR(40)  NOT NULL,
    target_type   VARCHAR(40),
    target_id     BIGINT,
    ip_address    VARCHAR(45),
    details       VARCHAR(255),
    CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_user_id) REFERENCES users (id)
);

-- Indexes
CREATE UNIQUE INDEX IF NOT EXISTS ux_appointments_active_patient
    ON appointments (session_id, patient_id) WHERE status <> 'CANCELLED';
CREATE INDEX IF NOT EXISTS ix_sessions_doctor_date ON sessions (doctor_id, session_date);
CREATE INDEX IF NOT EXISTS ix_sessions_room_date ON sessions (room_id, session_date);
CREATE INDEX IF NOT EXISTS ix_sessions_date_status ON sessions (session_date, status);
CREATE INDEX IF NOT EXISTS ix_appointments_patient ON appointments (patient_id);
CREATE INDEX IF NOT EXISTS ix_appointments_session_status ON appointments (session_id, status);
CREATE INDEX IF NOT EXISTS ix_chat_consultation_time ON chat_messages (consultation_id, sent_at);
CREATE INDEX IF NOT EXISTS ix_notifications_user_read ON notifications (user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_audit_created ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS ix_audit_action ON audit_logs (action);

-- Append-only audit log. The body is a single-quoted string because Spring splits scripts on ';'.
CREATE OR REPLACE FUNCTION audit_logs_block_change() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''audit_logs is append-only''; END;';
DROP TRIGGER IF EXISTS audit_logs_no_change ON audit_logs;
CREATE TRIGGER audit_logs_no_change BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION audit_logs_block_change();
