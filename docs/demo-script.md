# MediChannel — 10-Minute Live Demo Script

**System:** Lanka Care Hospital Channelling & Appointment System  
**Deployment:** Vercel (Next.js) · Render (Spring Boot API + STOMP `wss://`) · Neon (PostgreSQL)

---

## Pre-Demo Checklist (T-10 minutes)

1. **Wake the Render free web service (T-5 min minimum):** Open `https://<render-api-url>/actuator/health` in a tab and confirm `{"status":"UP"}` (with no internal details exposed).
2. **Prepare browser windows / profiles** (separate profiles so `mc_session` cookies stay isolated):
   - **Window A (Chrome Profile 1 — Patient):** Logged in as a seeded `CUSTOMER` account (e.g., `patient1@example.test`, password kept only in submission notes — never shown on screen).
   - **Window B (Chrome Profile 2 — Doctor):** Logged in as the seeded `DOCTOR` who owns today's sessions.
   - **Window C (Chrome Profile 3 — Manager):** Logged in as a seeded `MANAGER` account (`manager1@lankacare.test`).
   - **Window D (Incognito — Guest / Admin):** Used first as a guest for public search, then as `ADMIN` for the audit log, plus a tab open to the **Neon SQL Editor**.
3. **Verify demo data:** Confirm today has at least one `OPEN` physical session, one `IN_PROGRESS` session, and one `OPEN`/`IN_PROGRESS` online session (re-seed if needed before starting).
4. **Screen arrangement:** For Steps 3–5, place Window A (Patient) and Window B (Doctor) side by side so live STOMP updates are immediately visible.

---

## Step-by-Step Script (10 Minutes Total)

### 0:00 – 1:30 · Architecture, Security & Auth (`member1`)
- **Browser:** Window D (Incognito -> Admin) + Neon SQL Editor.
- Show the landing page and sign in as `ADMIN` -> lands on `/admin` dashboard.
- Briefly point out the **HTTP-only cookie** (`mc_session`) in DevTools Application tab (not readable via `document.cookie`) and mention 5-attempt lockout + bcrypt.
- Open **Neon SQL Editor** and run a quick `SELECT` on `patients` (`full_name_enc`, `nic_enc`, `phone_enc`) and `consultations` (`diagnosis_enc`, `prescription_enc`) to show AES-256-GCM ciphertext stored at rest while the app displays decrypted values only to authorised users.

### 1:30 – 3:30 · Catalogue, Doctor Search & Session Scheduling (`member2`)
- **Browser:** Window D (Guest) -> Window C (Manager).
- As a guest, open `/doctors`, filter by specialisation and date, and open a doctor's profile (`/doctors/[id]`) and public session page (`/sessions/[id]`) showing live **Numbers left** (`ConnectionStatus: Live`).
- Switch to Window C (`MANAGER`): show `/manager/sessions` and highlight BR-01/BR-02 validation (physical requires room, overlap blocked) and caching (`Cache-Control` headers).

### 3:30 – 5:30 · Physical & Online Booking, Reception Check-In & Access Control (`member3`)
- **Browser:** Window A (Patient) + Window C (Manager) + Window D (Guest on `/sessions/[id]`).
- **Live Availability (`RT-02`):** Keep Window D on `/sessions/[id]` while Window A books a **PHYSICAL** appointment. Point out the confirmation booking reference, issued appointment number, and **Numbers left** dropping immediately in Window D without refreshing.
- In Window C (`MANAGER`), open `/manager/reception`, search by booking reference or NIC, mark the patient **Arrived**, and record payment (`CASH`/`CARD`).
- In Window A (`CUSTOMER`), book an **ONLINE** appointment as well so it is ready for Step 5.
- **Role Access Control Check:** In Window A (`CUSTOMER`), navigate directly to `/manager` -> middleware blocks and redirects away from the manager area. Open DevTools Console (or Network) and call `fetch('/api/proxy/manager/dashboard/today')` -> confirm **`403 FORBIDDEN`** with standard JSON error format.

### 5:30 – 7:30 · Live Queue Control (`RT-01`) & Notifications (`RT-04`) (`member4`)
- **Browser:** Window B (Doctor) side by side with Window A (Patient on `/patient/appointments/[id]`).
- In Window B (`DOCTOR`), open today's session (`/doctor/sessions/[id]`), click **Start session** (if `OPEN`), then click **Call next patient**.
- Point out in real time:
  - Window A's **Now serving** number updates instantly (`RT-01`) and **Patients before you** recalculates.
  - Window A receives a live **Notification toast** and unread count badge on `NotificationBell` (`RT-04`: `CALLED` / `THREE_AWAY`).
- Show that physical patients who have not checked in at reception are skipped when calling next (BR-08).

### 7:30 – 9:15 · Online Consultation Chat (`RT-03`), Notes & Printable Summary (`member4`)
- **Browser:** Window B (Doctor) side by side with Window A (Patient).
- In Window B (`DOCTOR`), open the online session, call the patient's online appointment, and click **Open consultation** (`/doctor/consultations/[id]`).
- In Window A (`CUSTOMER`), click the `CONSULTATION_STARTED` notification (or appointment detail button) to enter `/patient/consultations/[id]`.
- Demonstrate:
  - **Presence** (`Doctor is online` / `Patient is online`) and **Typing indicator** while typing.
  - Exchange messages between doctor and patient; briefly show `chat_messages.content_enc` ciphertext in Neon SQL Editor.
  - Doctor enters **Diagnosis**, **Advice**, and **Prescription**, clicks **Save notes**, then clicks **End consultation** and confirms.
  - Patient's chat immediately switches to **read-only** (`ENDED` event) and shows **View summary** -> open `/patient/consultations/[id]/summary` and trigger **Print summary** preview (clean one-page A4 output).
- Confirm in Window D (`ADMIN` -> `/admin/audit-logs`) that `CONSULTATION_OPENED` was recorded with no medical text in `details`, and note that `MANAGER`/`ADMIN` receive `403` on `/api/consultations/{id}`.

### 9:15 – 10:00 · Session Cancellation Notification & Wrap-Up (`member4` + `member1`)
- **Browser:** Window C (Manager) + Window A (Patient).
- In Window C (`MANAGER`), cancel a future `OPEN` session with a reason -> Window A immediately receives a `SESSION_CANCELLED` notification toast (`RT-04`) and the session status flips to `Cancelled`.
- Conclude with a 20-second recap of test coverage, encryption-at-rest, and real-time guarantees.

---

## Fallback Plan

- **If Render cold-starts or drops mid-demo:** Re-hit `/actuator/health`, allow 20–30 s, and let the frontend STOMP client auto-reconnect (`Reconnecting…` -> `Live`) — which itself demonstrates reconnect resilience!
- **If Wi-Fi or external hosting is unavailable during the viva:** Switch immediately to the pre-recorded 8–10 minute backup demo video (recorded by `member4` following this exact script on the live hosted URLs) and narrate each section live per the presenter split.
