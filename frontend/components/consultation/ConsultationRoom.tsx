"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { MessageBubble } from "@/components/consultation/MessageBubble";
import { TypingIndicator } from "@/components/consultation/TypingIndicator";
import { ConnectionStatus } from "@/components/live/ConnectionStatus";
import { useStomp } from "@/hooks/live/useStomp";
import { ApiError, api } from "@/lib/api";
import type { Role } from "@/lib/types/auth";
import type { ChatEvent, WsErrorMessage } from "@/lib/types/realtime";

export type ConsultationDetail = {
  id: number;
  appointmentId: number;
  sessionId: number;
  appointmentNumber: number;
  bookingRef: string;
  status: "OPEN" | "ENDED";
  sessionType: "PHYSICAL" | "ONLINE";
  sessionDate: string;
  doctorName: string;
  specialisationName: string;
  patientName: string;
  reason: string | null;
  diagnosis: string | null;
  advice: string | null;
  prescription: string | null;
  startedAt: string;
  endedAt: string | null;
};

export type ChatMessageItem = {
  id: number;
  consultationId: number;
  senderRole: Role;
  content: string;
  sentAt: string;
};

type MessagePage = {
  items: ChatMessageItem[];
};

export type ConsultationRoomProps = {
  consultationId: number;
  viewerRole: "CUSTOMER" | "DOCTOR";
  initialConsultation?: ConsultationDetail | null;
  onStatusChange?: (status: "OPEN" | "ENDED") => void;
  embedded?: boolean;
};

const MAX_MESSAGE_LENGTH = 1_000;
const TYPING_IDLE_MS = 2_000;
const TYPING_THROTTLE_MS = 1_200;
const REMOTE_TYPING_TIMEOUT_MS = 3_000;

async function fetchRoomData(consultationId: number, skipDetail: boolean): Promise<{
  detail: ConsultationDetail | null;
  messages: ChatMessageItem[];
}> {
  const [detail, page] = await Promise.all([
    skipDetail ? Promise.resolve(null) : api.get<ConsultationDetail>(`/consultations/${consultationId}`),
    api.get<MessagePage>(`/consultations/${consultationId}/messages?page=0&size=100`),
  ]);
  return { detail, messages: page.items ?? [] };
}

function initialsOf(name: string): string {
  const parts = name.replace(/^Dr\.?\s+/i, "").trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Shared real-time consultation chat room (RT-03) for patient and doctor views.
 */
export function ConsultationRoom({
  consultationId,
  viewerRole,
  initialConsultation = null,
  onStatusChange,
  embedded = false,
}: ConsultationRoomProps) {
  const { status: connection, subscribe, publish } = useStomp();
  const [consultation, setConsultation] = useState<ConsultationDetail | null>(initialConsultation);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [wsError, setWsError] = useState<string | null>(null);
  const [otherOnline, setOtherOnline] = useState<boolean | null>(null);
  const [otherTyping, setOtherTyping] = useState(false);
  const [endedViaEvent, setEndedViaEvent] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const typingIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remoteTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef<number>(0);
  const typingActiveRef = useRef<boolean>(false);

  const otherRole: Role = viewerRole === "DOCTOR" ? "CUSTOMER" : "DOCTOR";
  const activeDetail = initialConsultation ?? consultation;
  const isEnded = endedViaEvent || activeDetail?.status === "ENDED";

  const reload = useCallback(async () => {
    setLoadError(null);
    setAccessDenied(false);
    setLoading(true);
    try {
      const data = await fetchRoomData(consultationId, Boolean(initialConsultation));
      if (data.detail) setConsultation(data.detail);
      setMessages(data.messages);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setAccessDenied(true);
      } else {
        setLoadError("Could not load this consultation chat.");
      }
    } finally {
      setLoading(false);
    }
  }, [consultationId, initialConsultation]);

  useEffect(() => {
    let active = true;
    fetchRoomData(consultationId, Boolean(initialConsultation))
      .then((data) => {
        if (!active) return;
        if (data.detail) setConsultation(data.detail);
        setMessages(data.messages);
        setLoadError(null);
        setAccessDenied(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setAccessDenied(true);
        } else {
          setLoadError("Could not load this consultation chat.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [consultationId, initialConsultation]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, otherTyping]);

  useEffect(() => {
    if (accessDenied) return;
    const unsubRoom = subscribe<ChatEvent>(`/topic/consultations/${consultationId}`, (event) => {
      if (event.type === "MESSAGE" && event.content && event.senderRole) {
        const msgId = event.messageId ?? Date.now();
        setMessages((prev) => {
          if (prev.some((m) => m.id === msgId)) return prev;
          return [
            ...prev,
            {
              id: msgId,
              consultationId: event.consultationId,
              senderRole: event.senderRole as Role,
              content: event.content as string,
              sentAt: event.sentAt,
            },
          ];
        });
        if (event.senderRole === otherRole) {
          setOtherTyping(false);
        }
      } else if (event.type === "TYPING" && event.senderRole === otherRole) {
        const isTyping = Boolean(event.typing);
        setOtherTyping(isTyping);
        if (remoteTypingTimerRef.current) clearTimeout(remoteTypingTimerRef.current);
        if (isTyping) {
          remoteTypingTimerRef.current = setTimeout(() => setOtherTyping(false), REMOTE_TYPING_TIMEOUT_MS);
        }
      } else if (event.type === "PRESENCE" && event.senderRole === otherRole) {
        setOtherOnline(Boolean(event.online));
      } else if (event.type === "ENDED") {
        setEndedViaEvent(true);
        setConsultation((prev) => (prev ? { ...prev, status: "ENDED" } : prev));
        setOtherTyping(false);
        onStatusChange?.("ENDED");
      }
    });

    const unsubErr = subscribe<WsErrorMessage>("/user/queue/errors", (err) => {
      setWsError(err.message || "Message could not be sent.");
    });

    return () => {
      unsubRoom();
      unsubErr();
      if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
      if (remoteTypingTimerRef.current) clearTimeout(remoteTypingTimerRef.current);
    };
  }, [accessDenied, consultationId, otherRole, onStatusChange, subscribe]);

  function stopTyping() {
    if (typingIdleTimerRef.current) {
      clearTimeout(typingIdleTimerRef.current);
      typingIdleTimerRef.current = null;
    }
    if (typingActiveRef.current) {
      typingActiveRef.current = false;
      publish(`/app/consultations/${consultationId}/typing`, { typing: false });
    }
  }

  function handleDraftChange(nextValue: string) {
    setDraft(nextValue);
    if (isEnded) return;
    const now = Date.now();
    if (!typingActiveRef.current || now - lastTypingSentRef.current >= TYPING_THROTTLE_MS) {
      typingActiveRef.current = true;
      lastTypingSentRef.current = now;
      publish(`/app/consultations/${consultationId}/typing`, { typing: true });
    }
    if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
    typingIdleTimerRef.current = setTimeout(() => {
      stopTyping();
    }, TYPING_IDLE_MS);
  }

  function handleSend() {
    if (isEnded) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setWsError(`Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.`);
      return;
    }
    setWsError(null);
    const sent = publish(`/app/consultations/${consultationId}/send`, { content: trimmed });
    if (!sent) {
      setWsError("You are currently offline. Please wait for the connection to resume.");
      return;
    }
    stopTyping();
    setDraft("");
  }

  if (accessDenied) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] p-8 text-center shadow-sm"
      >
        <h1 className="text-xl font-semibold text-[var(--color-ink-strong,#0f172a)]">
          You do not have access to this consultation
        </h1>
        <p className="mt-2 text-sm text-[var(--color-ink-muted,#475569)]">
          Only the patient and treating doctor can open a private consultation room.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] p-6 text-sm text-[var(--color-ink-muted,#475569)]">
        Loading consultation room…
      </div>
    );
  }

  if (loadError || !activeDetail) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--color-danger-soft,#ffe4e6)] px-4 py-3 text-sm text-[var(--color-danger,#be123c)]"
      >
        <span>{loadError ?? "Consultation not found."}</span>
        <button
          type="button"
          onClick={() => void reload()}
          className="inline-flex h-8 items-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-3 text-xs font-semibold text-[var(--color-ink,#1e293b)]"
        >
          Try again
        </button>
      </div>
    );
  }

  const otherName = viewerRole === "DOCTOR" ? activeDetail.patientName : activeDetail.doctorName;
  const presenceLabel =
    viewerRole === "DOCTOR"
      ? otherOnline
        ? "Patient is online"
        : "Patient offline"
      : otherOnline
        ? "Doctor is online"
        : "Doctor offline";
  const overLimit = draft.length > MAX_MESSAGE_LENGTH;

  return (
    <div className="space-y-4">
      {!embedded && (
        <>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-soft,#e0f2fe)] text-sm font-semibold text-[var(--color-brand-strong,#0c4a6e)]"
              >
                {initialsOf(otherName)}
              </div>
              <div>
                <h1 className="text-2xl font-semibold text-[var(--color-ink-strong,#0f172a)]">
                  {otherName}
                </h1>
                <p className="text-sm text-[var(--color-ink-muted,#475569)]">
                  Online consultation · {activeDetail.specialisationName} · Appointment{" "}
                  {activeDetail.appointmentNumber}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex h-6 items-center rounded-full bg-[var(--color-accent-soft,#ede9fe)] px-2.5 text-xs font-semibold text-[var(--color-accent,#6d28d9)]">
                Online
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink-muted,#475569)]">
                <span
                  aria-hidden="true"
                  className={`inline-block size-2 rounded-full ${
                    otherOnline
                      ? "bg-[var(--color-success-dot,#10b981)]"
                      : "bg-[var(--color-line-strong,#cbd5e1)]"
                  }`}
                />
                {presenceLabel}
              </span>
              <ConnectionStatus status={connection} />
            </div>
          </header>

          <div className="rounded-lg bg-[var(--color-brand-subtle,#f0f9ff)] px-4 py-3 text-sm text-[var(--color-brand-strong,#0c4a6e)] ring-1 ring-inset ring-[var(--color-brand-soft,#e0f2fe)]">
            This chat is private and encrypted. Only you and {otherName} can read it.
          </div>
        </>
      )}

      {wsError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg bg-[var(--color-danger-soft,#ffe4e6)] px-4 py-3 text-sm text-[var(--color-danger,#be123c)]"
        >
          <span>{wsError}</span>
          <button
            type="button"
            onClick={() => setWsError(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <section
        aria-label="Chat"
        className="flex h-[560px] flex-col rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-line,#e2e8f0)] px-4 py-3">
          <h2 className="text-base font-semibold text-[var(--color-ink-strong,#0f172a)]">
            Chat
          </h2>
          <div className="flex items-center gap-3">
            {embedded && (
              <>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink-muted,#475569)]">
                  <span
                    aria-hidden="true"
                    className={`inline-block size-2 rounded-full ${
                      otherOnline
                        ? "bg-[var(--color-success-dot,#10b981)]"
                        : "bg-[var(--color-line-strong,#cbd5e1)]"
                    }`}
                  />
                  {presenceLabel}
                </span>
                <ConnectionStatus status={connection} />
              </>
            )}
            <span className="text-xs text-[var(--color-ink-subtle,#64748b)]">
              Encrypted · private
            </span>
          </div>
        </div>

        <div aria-live="polite" className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <p className="py-12 text-center text-sm text-[var(--color-ink-muted,#475569)]">
              No messages yet. Send a message below to begin the consultation.
            </p>
          ) : (
            messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                content={msg.content}
                senderLabel={msg.senderRole === "DOCTOR" ? activeDetail.doctorName : activeDetail.patientName}
                sentAt={msg.sentAt}
                isOwn={msg.senderRole === viewerRole}
              />
            ))
          )}
          {otherTyping && <TypingIndicator label={otherName} />}
          <div ref={listEndRef} />
        </div>

        {isEnded ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-lg border-t border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface-muted,#f8fafc)] px-4 py-3 text-sm text-[var(--color-ink-muted,#475569)]">
            <span>This consultation has ended. Chat is now read-only.</span>
            {viewerRole === "CUSTOMER" && (
              <Link
                href={`/patient/consultations/${consultationId}/summary`}
                className="inline-flex h-9 items-center rounded-md bg-[var(--color-brand,#0369a1)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--color-brand-hover,#075985)]"
              >
                View summary
              </Link>
            )}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="rounded-b-lg border-t border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] px-4 py-3"
          >
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor="chat-composer" className="sr-only">
                  Write a message
                </label>
                <textarea
                  id="chat-composer"
                  rows={1}
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Write a message"
                  aria-invalid={overLimit}
                  className="block min-h-[44px] max-h-32 w-full resize-y rounded-md border border-[var(--color-line-input,#64748b)] bg-[var(--color-surface,#ffffff)] px-3 py-2 text-base text-[var(--color-ink,#1e293b)] placeholder:text-[var(--color-ink-subtle,#64748b)] focus:border-[var(--color-brand,#0369a1)] focus:outline-2 focus:outline-offset-1 focus:outline-[var(--color-brand,#0369a1)] aria-[invalid=true]:border-[var(--color-danger,#be123c)]"
                />
              </div>
              <button
                type="submit"
                disabled={overLimit || draft.trim().length === 0 || connection !== "connected"}
                className="inline-flex h-[44px] shrink-0 items-center justify-center rounded-md bg-[var(--color-brand,#0369a1)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-brand-hover,#075985)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Send
              </button>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs">
              <span className="text-[var(--color-ink-subtle,#64748b)]">
                Press Enter to send, Shift+Enter for a new line
              </span>
              <span
                className={`tabular-nums ${
                  overLimit
                    ? "font-semibold text-[var(--color-danger,#be123c)]"
                    : "text-[var(--color-ink-subtle,#64748b)]"
                }`}
              >
                {draft.length} / {MAX_MESSAGE_LENGTH}
              </span>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
