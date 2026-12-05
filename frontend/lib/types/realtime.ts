import type { Role } from "@/lib/types/auth";

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

export type RealtimeSessionStatus =
  | "SCHEDULED"
  | "OPEN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

/** Payload broadcast on /topic/sessions/{id}/availability (RT-02). */
export type AvailabilityMessage = {
  sessionId: number;
  numbersLeft: number;
  activeCount: number;
  maxPatients: number;
  lastIssuedNumber: number;
  status: RealtimeSessionStatus;
};

/** Payload broadcast on /topic/sessions/{id}/queue (RT-01). */
export type QueueMessage = {
  sessionId: number;
  status: RealtimeSessionStatus;
  nowServing: number;
  delayMinutes: number;
  updatedAt: string;
};

export type ChatEventType = "MESSAGE" | "TYPING" | "PRESENCE" | "ENDED";

/** Payload broadcast on /topic/consultations/{id} (RT-03). */
export type ChatEvent = {
  type: ChatEventType;
  consultationId: number;
  messageId?: number | null;
  senderRole?: Role | null;
  content?: string | null;
  typing?: boolean | null;
  online?: boolean | null;
  sentAt: string;
};

export type NotificationType =
  | "CALLED"
  | "THREE_AWAY"
  | "SESSION_DELAYED"
  | "SESSION_CANCELLED"
  | "CONSULTATION_STARTED";

/** Payload delivered on /user/queue/notifications and /api/notifications (RT-04). */
export type NotificationDto = {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  sessionId: number | null;
  appointmentId: number | null;
  createdAt: string;
  read: boolean;
};

/** Payload delivered on /user/queue/errors for STOMP send/validation failures. */
export type WsErrorMessage = {
  code: string;
  message: string;
};
