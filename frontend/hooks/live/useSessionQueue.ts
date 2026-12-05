"use client";

import { useEffect, useState } from "react";

import { useStomp } from "@/hooks/live/useStomp";
import type {
  ConnectionStatus,
  QueueMessage,
  RealtimeSessionStatus,
} from "@/lib/types/realtime";

export type InitialSessionQueue = {
  nowServing: number;
  status: RealtimeSessionStatus;
  delayMinutes?: number;
  updatedAt?: string | null;
};

export type UseSessionQueueResult = {
  nowServing: number;
  status: RealtimeSessionStatus;
  delayMinutes: number;
  updatedAt: string | null;
  connection: ConnectionStatus;
};

/**
 * Subscribes to /topic/sessions/{id}/queue (RT-01) starting from REST initial data.
 */
export function useSessionQueue(
  sessionId: number,
  initial: InitialSessionQueue,
): UseSessionQueueResult {
  const { status: connection, subscribe } = useStomp();
  const [live, setLive] = useState<{
    sessionId: number;
    nowServing: number;
    status: RealtimeSessionStatus;
    delayMinutes: number;
    updatedAt: string | null;
  } | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    return subscribe<QueueMessage>(
      `/topic/sessions/${sessionId}/queue`,
      (msg) => {
        if (msg.sessionId !== sessionId) return;
        setLive({
          sessionId: msg.sessionId,
          nowServing: msg.nowServing,
          status: msg.status,
          delayMinutes: msg.delayMinutes,
          updatedAt: msg.updatedAt ?? null,
        });
      },
    );
  }, [sessionId, subscribe]);

  const current = live && live.sessionId === sessionId ? live : null;

  return {
    nowServing: current ? current.nowServing : initial.nowServing,
    status: current ? current.status : initial.status,
    delayMinutes: current ? current.delayMinutes : (initial.delayMinutes ?? 0),
    updatedAt: current ? current.updatedAt : (initial.updatedAt ?? null),
    connection,
  };
}
