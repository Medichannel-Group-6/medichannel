"use client";

import { useEffect, useState } from "react";

import { useStomp } from "@/hooks/live/useStomp";
import type {
  AvailabilityMessage,
  ConnectionStatus,
  RealtimeSessionStatus,
} from "@/lib/types/realtime";

export type InitialAvailability = {
  numbersLeft: number;
  activeCount?: number;
  maxPatients?: number;
  lastIssuedNumber?: number;
  status: RealtimeSessionStatus;
};

export type UseAvailabilityResult = {
  numbersLeft: number;
  activeCount: number;
  maxPatients: number;
  lastIssuedNumber: number;
  status: RealtimeSessionStatus;
  connection: ConnectionStatus;
};

/**
 * Subscribes to /topic/sessions/{id}/availability (RT-02) starting from REST initial data so
 * pages stay usable even if WebSocket is offline.
 */
export function useAvailability(
  sessionId: number,
  initial: InitialAvailability,
): UseAvailabilityResult {
  const { status: connection, subscribe } = useStomp();
  const [live, setLive] = useState<{
    sessionId: number;
    numbersLeft: number;
    activeCount: number;
    maxPatients: number;
    lastIssuedNumber: number;
    status: RealtimeSessionStatus;
  } | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    return subscribe<AvailabilityMessage>(
      `/topic/sessions/${sessionId}/availability`,
      (msg) => {
        if (msg.sessionId !== sessionId) return;
        setLive({
          sessionId: msg.sessionId,
          numbersLeft: msg.numbersLeft,
          activeCount: msg.activeCount,
          maxPatients: msg.maxPatients,
          lastIssuedNumber: msg.lastIssuedNumber,
          status: msg.status,
        });
      },
    );
  }, [sessionId, subscribe]);

  const current = live && live.sessionId === sessionId ? live : null;

  return {
    numbersLeft: current ? current.numbersLeft : initial.numbersLeft,
    activeCount: current ? current.activeCount : (initial.activeCount ?? 0),
    maxPatients: current ? current.maxPatients : (initial.maxPatients ?? initial.numbersLeft),
    lastIssuedNumber: current ? current.lastIssuedNumber : (initial.lastIssuedNumber ?? 0),
    status: current ? current.status : initial.status,
    connection,
  };
}
