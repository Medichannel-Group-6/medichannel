# MediChannel test plan

## Purpose

Verify the patient booking and profile flows, staff reception and reporting, access control,
privacy, encryption, live queue, and operational requirements before submission.

## Environments

- **Local:** PostgreSQL test database, Spring Boot API, and Next.js frontend; use fictional seed
  data and browser developer tools where appropriate.
- **Live:** deployed Vercel frontend and Render API backed by Neon; repeat the end-to-end and
  real-time cases after the final deployment.

Test account credentials are in the submission form, not in Git. Use only fictional patient
details. Record a short evidence reference (screenshot, API response, or SQL result) with each
live result.

## Test cases

| ID | Area | Requirement | Steps | Expected result | Type (API/UI/WS/DB) | Owner | Result |
|---|---|---|---|---|---|---|---|
| T-01 | Auth | BR-10 registration validation | Register with a valid 12-digit NIC, `0771234567`, and a password containing a letter, digit, and symbol. | Registration succeeds and creates a CUSTOMER account. | API | M1 | |
| T-02 | Auth | BR-10 NIC validation | Submit `12345` as NIC, then submit a valid old-format NIC. | Invalid NIC is rejected with a field error; valid NIC is accepted. | API | M1 | |
| T-03 | Auth | BR-10 phone and password validation | Submit an invalid phone and then a password missing a required character class. | Both invalid fields are rejected with field errors. | API | M1 | |
| T-04 | Auth | Duplicate email | Register an email already assigned to an account. | HTTP 409 with `EMAIL_TAKEN`; no second account is created. | API | M1 | |
| T-05 | Auth | Duplicate NIC | Register a new email with an already registered NIC. | HTTP 409 with `NIC_TAKEN`; no second patient is created. | API | M1 | |
| T-06 | Auth | General login error | Attempt login with an unknown email, a wrong password, and a locked account. | Each response uses the same general 401 login error and does not reveal which condition occurred. | API | M1 | |
| T-07 | Auth | Login lockout | Enter the wrong password five times, then retry before 15 minutes and after the lock expires. | Account locks for 15 minutes; the error remains generic; login works after the lock expires with the right password. | API | M1 | |
| T-08 | Auth | Forced staff password change | Log in to a seeded staff account that requires a password change and call a protected API. | API returns `PASSWORD_CHANGE_REQUIRED`; after changing the password the protected API works. | API/UI | M1 | |
| T-09 | Permissions | Guest patient route | Open `/patient` in a private browser without a session cookie. | Browser redirects to login and returns to the requested route after authentication. | UI | M1 | |
| T-10 | Permissions | Patient cannot call manager API | Use a CUSTOMER token for a manager reception or report endpoint. | HTTP 403; no manager data is returned. | API | M1/M3 | |
| T-11 | Permissions | Appointment ownership | As patient A, request patient B's appointment detail and cancel endpoint. | Both requests return 403; appointment state is unchanged. | API | M3 | |
| T-12 | Permissions | Manager/admin consultation privacy | Try to read a consultation using MANAGER and ADMIN accounts. | Both requests return 403 and no medical content is disclosed. | API | M4 | |
| T-13 | Permissions | Doctor session ownership | Doctor A opens Doctor B's session or patient list. | HTTP 403; no patient list is returned. | API | M4 | |
| T-14 | Permissions | Admin cannot deactivate self | Attempt to deactivate the currently authenticated ADMIN account. | HTTP 409 with `CANNOT_CHANGE_OWN_ACCOUNT`; account remains active. | API | M1 | |
| T-15 | Permissions | Consultation subscription authorization | Subscribe as a patient to another patient's consultation topic. | STOMP subscription is rejected with an authorization error. | WS | M4 | |
| T-16 | BR-01 | Session type and room constraints | Create a PHYSICAL session without a room, then an ONLINE session with a room. | Both requests are rejected; valid PHYSICAL-with-room and ONLINE-without-room sessions save. | API/DB | M2 | |
| T-17 | BR-02 | Doctor and room overlap | Create two sessions that overlap for one doctor, then two PHYSICAL sessions that overlap in one room. | Both overlaps are rejected with the relevant conflict response. | API | M2 | |
| T-18 | BR-03 | Concurrent last-number booking | Have two distinct patients book the last available number at the same time. | Exactly one succeeds; the other receives `SESSION_FULL`; no duplicate number exists. | API/DB | M3 | |
| T-19 | BR-03 | Number allocation after cancellation | Book numbers 1 and 2, cancel number 2, then book again. | The next appointment receives number 3; number 2 remains on the cancelled row. | API/DB | M3 | |
| T-20 | BR-04 | One active booking per patient/session | Book one session twice for the same patient, cancel the first booking, then book again. | Second active booking is rejected with `DUPLICATE_BOOKING`; after cancellation a new booking is allowed. | API | M3 | |
| T-21 | BR-05 | Self-booking cutoff | Try booking 60 minutes before a PHYSICAL start and 30 minutes before an ONLINE start, then just before each cutoff. | Booking at/after the cutoff returns `BOOKING_CLOSED`; booking before it is allowed when the session is OPEN. | API | M3 | |
| T-22 | BR-05 | Session must be open | Attempt to book a SCHEDULED, IN_PROGRESS, and CANCELLED session as a patient. | Each request is rejected with `SESSION_NOT_OPEN`. | API | M3 | |
| T-23 | BR-06 | Estimated queue time | Check number 3 for a session with 10 minutes per patient and a 15-minute delay. | Estimate equals session start plus 35 minutes. | API/UI | M3 | |
| T-24 | BR-07 | Patient cancellation window | Cancel an unpaid BOOKED appointment 3 hours 1 minute before start, then 2 hours 59 minutes before start. | First cancellation succeeds; second returns `CANCEL_WINDOW_PASSED`; the row is retained. | API | M3 | |
| T-25 | BR-07 | Paid or non-BOOKED cancellation | Try patient cancellation for a PAID booking and for an ARRIVED appointment. | Both requests return `CANCEL_NOT_ALLOWED`; status and payment history remain unchanged. | API | M3 | |
| T-26 | BR-08 | Appointment state transitions | Try reception check-in for a PHYSICAL BOOKED appointment and an ONLINE appointment; try an invalid reverse transition. | The valid physical booking becomes ARRIVED; online arrival and invalid moves return `INVALID_STATUS_TRANSITION`. | API | M3/M4 | |
| T-27 | BR-09 | Consultation privacy and lifecycle | Open a consultation as its patient and treating doctor; then end it and try to send a message. | Participants can read it; after ending it is read-only and messages are rejected. | API/WS | M4 | |
| T-28 | BR-10 | NIC/email uniqueness and format | Register two customers with the same normalized email or NIC using different casing. | Duplicate is rejected with 409; only hashes are used to enforce uniqueness. | API/DB | M1 | |
| T-29 | BR-11 | Retain history | Cancel an appointment and mark feedback DELETED; inspect their rows. | Both records remain stored with changed status; neither row is physically deleted. | API/DB | M3 | |
| T-30 | BR-11 | Colombo dates and LKR money | Compare a session date, appointment timestamps, report date grouping, and payment amount across UI/API/DB. | Dates use Asia/Colombo; money uses decimal LKR values without floating-point rounding errors. | API/DB | All | |
| T-31 | Encryption | Patient personal data at rest | Register a fictional patient and inspect patient columns in the database. | Name, NIC, DOB, phone, and address columns contain ciphertext; NIC hash is not plaintext. | DB | M1 | |
| T-32 | Encryption | Medical data at rest | Book an appointment, save consultation notes, and exchange chat messages; inspect the database. | Reason, diagnosis, advice, prescription, and chat are ciphertext in their `_enc` columns. | DB | M1/M3/M4 | |
| T-33 | Encryption | Randomized encryption | Save the same fictional NIC value twice in isolated test records and compare ciphertext. | Ciphertexts differ because each value has a random IV. | DB | M1 | |
| T-34 | Secrets | No committed credentials | Search tracked files and Git history for environment values and credentials. | No real keys, passwords, tokens, or database credentials are present; example files contain names only. | DB | M1 | |
| T-35 | RT-01 | Now-serving update | Open a patient appointment in one browser and have the doctor call the next patient in another. | Patient page displays the new now-serving number without a manual refresh. | WS/UI | M4 | |
| T-36 | RT-02 | Numbers-left update | View a public session in two browsers and book/cancel in one browser. | Both browsers show updated numbers left; cancelled numbers are not reused. | WS/UI | M4 | |
| T-37 | RT-03 | Chat, typing, reconnect | Open the same online consultation as patient and doctor, type, exchange a message, then disconnect/reconnect one client. | Typing status appears; messages persist; client reconnects and resumes updates; messages over 1000 characters are rejected. | WS/UI | M4 | |
| T-38 | RT-04 | Notifications | Have a patient approach three places from now-serving, be called, and trigger a delay/cancellation. | The patient receives the corresponding notification; unrelated users receive none. | WS/UI | M4 | |
| T-39 | Performance | Public cache headers | Request public doctor/specialisation data, then request an authenticated patient profile. | Public catalogue responses have a short public cache policy; personal responses are `no-store`. | API | M2 | |
| T-40 | Performance | Doctor cache eviction | Load a doctor profile, update it as MANAGER, then load it again. | Updated values and ratings are returned after the relevant cache eviction. | API | M2/M3 | |
| T-41 | Performance | Response compression | Request a sufficiently large JSON response with `Accept-Encoding: gzip`. | Server returns gzip-compressed response content. | API | M2 | |
| T-42 | Reception | Appointment search and privacy | Search reception by booking reference and valid NIC, then inspect returned fields. | Matching appointments appear; invalid search terms give a helpful 400; no reason or medical field is returned. | API/UI | M3 | |
| T-43 | Reception | Check-in and payment | Check in a same-day PHYSICAL booking, record its exact fee, then try duplicate payment and wrong amount. | Check-in and exact payment succeed; duplicate payment returns 409 and wrong amount returns 400. | API/UI | M3 | |
| T-44 | Reception | Walk-in booking | Look up an existing NIC, then create a fictional walk-in patient and book a same-day PHYSICAL session. | Existing patient is reused; new patient is encrypted and saved; appointment number and reference are returned without reason. | API/UI | M3 | |
| T-45 | Feedback | Submission and moderation | Submit feedback before completion, submit twice after completion, approve one item, and hide another. | Early submission and duplicate return their 409 codes; only approved feedback appears publicly; hidden/deleted feedback does not. | API/UI | M3 | |
| T-46 | Reports | Dashboard and date range | Open today's manager dashboard and request summary/report data for a valid range and a range over 366 days. | Dashboard totals match DB aggregates; long or reversed ranges return 400; no medical fields are present. | API/UI | M3 | |
