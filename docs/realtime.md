# MediChannel Real-Time Architecture (`RT-01` – `RT-04`)

This document describes the WebSocket and STOMP messaging layer implemented across the Spring Boot backend (`lk.lankacare.medichannel`) and Next.js frontend (`frontend/`).

---

## 1. Why Plain STOMP over WebSockets

MediChannel uses **STOMP over plain WebSocket (`/ws`)** without SockJS:

- **Structured pub/sub & user queues**: STOMP natively separates public/shared broadcasts (`/topic/...`), authenticated per-user deliveries (`/user/queue/...`), and client commands (`/app/...`).
- **Server-side authorisation hooks**: Every `CONNECT`, `SUBSCRIBE`, and `SEND` frame passes through Spring's `ChannelInterceptor` (`StompAuthChannelInterceptor`) before reaching the broker or controllers.
- **Modern browser & cloud compatibility**: Native WebSockets over `wss://` work cleanly across Vercel and Render without sticky-session overhead from SockJS HTTP fallbacks.

---

## 2. Endpoint, Broker & Transport Configuration

Configured in `backend/src/main/java/lk/lankacare/medichannel/config/WebSocketConfig.java`:

| Setting | Value | Purpose |
|---|---|---|
| Endpoint | `/ws` (no SockJS) | Single WebSocket upgrade path, permitted in `SecurityConfig` |
| Allowed origin | `app.frontend-url` (`FRONTEND_URL`) | Blocks cross-origin browser handshakes |
| Simple broker prefixes | `/topic`, `/queue` | In-memory topic and user-queue routing |
| Application prefix | `/app` | Routes client sends to `@MessageMapping` methods |
| User destination prefix | `/user` | Routes private user notifications and errors by `AuthUser.getName()` (`userId`) |
| Heartbeats | `10,000 ms / 10,000 ms` | Backed by `wsHeartbeatTaskScheduler` (`ThreadPoolTaskScheduler`, pool 2, prefix `ws-heartbeat-`) |
| Max message size | `8 KB` | Rejects oversized STOMP frames at transport layer |
| Send buffer / time limit | `512 KB` / `15 s` | Bounds memory usage for slow clients |

---

## 3. `ws-ticket` Authentication Flow

The browser stores the REST JWT inside an `HttpOnly` cookie (`mc_session`) managed by Next.js route handlers, so client-side JavaScript cannot read the token directly. Before opening or reconnecting a STOMP session, `frontend/lib/ws.ts` exchanges that cookie for a **60-second `typ=ws` ticket** via `POST /api/auth/ws-ticket`.

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Browser (lib/ws.ts)
    participant Next as Next.js Route (/api/auth/ws-ticket)
    participant SpringREST as Spring REST (/api/auth/ws-ticket)
    participant WS as Spring STOMP (/ws + StompAuthChannelInterceptor)

    Browser->>Next: POST /api/auth/ws-ticket (sends HttpOnly mc_session cookie)
    alt Logged-in user
        Next->>SpringREST: POST /api/auth/ws-ticket (Authorization: Bearer <access JWT>)
        SpringREST-->>Next: 200 { ticket (typ=ws, exp=60s), expiresInSeconds: 60 }
        Next-->>Browser: 200 { ticket, expiresInSeconds }
        Browser->>WS: STOMP CONNECT (Authorization: Bearer <ws-ticket>)
        WS->>WS: JwtService.parseWsTicket() + UserRepository active check
        WS-->>Browser: STOMP CONNECTED (Principal = AuthUser)
    else Guest (no cookie / 401)
        Next-->>Browser: 401 UNAUTHENTICATED
        Browser->>WS: STOMP CONNECT (no Authorization header)
        WS-->>Browser: STOMP CONNECTED (anonymous — availability topics only)
    end
```

Key security controls:
- `JwtAuthFilter` rejects tokens with `typ=ws` on REST endpoints.
- `StompAuthChannelInterceptor` calls `JwtService.parseWsTicket()` and rejects regular REST access tokens or inactive users on STOMP `CONNECT`.
- `frontend/lib/ws.ts` never stores the ticket in storage or logs, and clears `connectHeaders` immediately after `onConnect`.

---

## 4. STOMP Destinations & Server-Side Authorisation

All destinations use strict numeric-ID regexes in `StompAuthChannelInterceptor` and database-backed checks in `RealtimeAccessService`. Any unmatched or malformed destination throws `MessageDeliveryException("Forbidden")` (delivering a STOMP `ERROR` frame) and logs only the destination pattern and user ID.

| Command | Destination Pattern | Allowed Principals | Enforcement Class |
|---|---|---|---|
| `SUBSCRIBE` | `/topic/sessions/{id}/availability` | Anyone (guests + logged-in users) | `StompAuthChannelInterceptor` |
| `SUBSCRIBE` | `/topic/sessions/{id}/queue` | `MANAGER`, owning `DOCTOR`, or `CUSTOMER` with a non-cancelled appointment in that session | `RealtimeAccessService.canSubscribeQueue` |
| `SUBSCRIBE` | `/topic/consultations/{id}` | Treating `DOCTOR` or appointment's `CUSTOMER` only (never `MANAGER`/`ADMIN`) | `RealtimeAccessService.isConsultationParticipant` |
| `SUBSCRIBE` | `/user/queue/notifications` | Any authenticated user (own queue only) | `StompAuthChannelInterceptor` |
| `SUBSCRIBE` | `/user/queue/errors` | Any authenticated user (own queue only) | `StompAuthChannelInterceptor` |
| `SEND` | `/app/consultations/{id}/send` | Consultation participants only (consultation `OPEN`, session `ONLINE`) | `StompAuthChannelInterceptor` + `ChatService` |
| `SEND` | `/app/consultations/{id}/typing` | Consultation participants only (consultation `OPEN`, session `ONLINE`) | `StompAuthChannelInterceptor` + `ChatService` |

---

## 5. Domain Events to Live Broadcasts (`AFTER_COMMIT`)

All real-time listeners use `@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)` with `@Transactional(propagation = Propagation.REQUIRES_NEW)` so clients never receive updates from rolled-back database transactions.

| Domain Event | Listener | Real-Time Action |
|---|---|---|
| `AppointmentBookedEvent` | `LiveBroadcaster` | Broadcast `AvailabilityMessage` to `/topic/sessions/{id}/availability` |
| `AppointmentCancelledEvent` | `LiveBroadcaster` | Broadcast `AvailabilityMessage` to `/topic/sessions/{id}/availability` |
| `SessionDelayedEvent` | `LiveBroadcaster`, `NotificationService` | Broadcast `QueueMessage` + `AvailabilityMessage`; save & push `SESSION_DELAYED` to active patients |
| `SessionCancelledEvent` | `LiveBroadcaster`, `NotificationService` | Broadcast `QueueMessage` + `AvailabilityMessage`; save & push `SESSION_CANCELLED` to cancelled patients |
| `SessionStatusChangedEvent` | `LiveBroadcaster` | Broadcast `QueueMessage` + `AvailabilityMessage` |
| `QueueAdvancedEvent` | `LiveBroadcaster`, `NotificationService` | Broadcast `QueueMessage` + `AvailabilityMessage`; push `CALLED` to called patient and `THREE_AWAY` to 3rd waiting patient ahead |
| `ConsultationStartedEvent` | `NotificationService` | Push `CONSULTATION_STARTED` to patient for `ONLINE` appointments only |
| `ConsultationEndedEvent` | `ChatController` | Broadcast `ChatEventDto(type="ENDED")` to `/topic/consultations/{id}` |

---

## 6. Requirement Mapping (`RT-01` – `RT-04`)

| Requirement | Backend Classes | Frontend Files |
|---|---|---|
| **RT-01 Live Queue** | `QueueService`, `DoctorQueueController`, `LiveBroadcaster`, `QueueMessage` | `hooks/live/useSessionQueue.ts`, `components/live/LiveQueueStatus.tsx`, `components/doctor/SessionControlPanel.tsx` |
| **RT-02 Live Availability** | `LiveBroadcaster`, `AvailabilityMessage` | `hooks/live/useAvailability.ts`, `components/live/LiveNumbersLeft.tsx` |
| **RT-03 Encrypted Consultation Chat** | `ChatService`, `ChatController`, `PresenceTracker`, `ConsultationService`, `ChatEventDto` | `components/consultation/ConsultationRoom.tsx`, `MessageBubble.tsx`, `TypingIndicator.tsx`, `ConsultationNotesForm.tsx` |
| **RT-04 User Notifications** | `NotificationService`, `NotificationController`, `NotificationDto` | `hooks/live/useNotifications.ts`, `components/notifications/NotificationBell.tsx`, `Toast.tsx` |

---

## 7. Chat Validation, Presence, Typing & Reconnect

- **Validation & Encryption**: `ChatService.sendMessage()` trims input, enforces `1..1000` characters (errors go to `/user/queue/errors` via `@MessageExceptionHandler` with `VALIDATION_FAILED` or `CONSULTATION_CLOSED`), and persists via `ChatMessage` whose `content_enc` column uses `EncryptedStringConverter` (AES-256-GCM with random IV per message). The client renders text strictly with React escaping (`whitespace-pre-wrap`, no HTML).
- **Typing Indicators**: `ConsultationRoom.tsx` throttles `typing: true` frames and emits `typing: false` after 2 s idle; remote typing clears automatically after 3 s or on message arrival. Typing frames are never persisted.
- **Presence**: `PresenceTracker` listens to `SessionSubscribeEvent`, `SessionUnsubscribeEvent`, and `SessionDisconnectEvent` per STOMP session in a `ConcurrentHashMap`, broadcasting `PRESENCE` (`online: true/false`) to `/topic/consultations/{id}`.
- **Auto-Reconnect & Resubscribe**: `frontend/lib/ws.ts` maintains one lazy `@stomp/stompjs` `Client` per tab (`reconnectDelay: 5000`, heartbeats `10000/10000`) and a subscription registry that automatically re-creates every active subscription after each reconnect, fetching a fresh `ws-ticket` in `beforeConnect`. `ConnectionStatus.tsx` displays `Live`, `Reconnecting…`, or `Offline`.

---

## 8. Production (`wss://`)

In production, the Vercel frontend connects directly to the Render backend using `NEXT_PUBLIC_WS_URL=wss://<api>.onrender.com/ws`. Render terminates TLS so all WebSocket frames travel encrypted in transit, while `FRONTEND_URL` restricts the WebSocket handshake `Origin` header exclusively to the deployed Vercel app.
