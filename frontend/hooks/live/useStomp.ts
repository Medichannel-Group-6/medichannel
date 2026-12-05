"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ConnectionStatus } from "@/lib/types/realtime";
import {
  ensureConnected,
  onStatus,
  publish as wsPublish,
  subscribe as wsSubscribe,
} from "@/lib/ws";

export type UseStompResult = {
  status: ConnectionStatus;
  subscribe: <T>(destination: string, handler: (payload: T) => void) => () => void;
  publish: (destination: string, body: unknown) => boolean;
};

/**
 * React hook backed by the shared per-tab STOMP client.
 * Cleans up every subscription registered through it on unmount.
 */
export function useStomp(): UseStompResult {
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const cleanupsRef = useRef<Set<() => void>>(new Set());

  useEffect(() => {
    const stopStatus = onStatus(setStatus);
    ensureConnected();

    const cleanups = cleanupsRef.current;
    return () => {
      stopStatus();
      for (const unsubscribe of cleanups) {
        unsubscribe();
      }
      cleanups.clear();
    };
  }, []);

  const subscribe = useCallback(
    <T,>(destination: string, handler: (payload: T) => void): (() => void) => {
      const unsubscribe = wsSubscribe<T>(destination, handler);
      const wrapped = () => {
        cleanupsRef.current.delete(wrapped);
        unsubscribe();
      };
      cleanupsRef.current.add(wrapped);
      return wrapped;
    },
    [],
  );

  const publish = useCallback((destination: string, body: unknown): boolean => {
    return wsPublish(destination, body);
  }, []);

  return { status, subscribe, publish };
}
