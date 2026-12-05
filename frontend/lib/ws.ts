"use client";

import { Client, type IMessage, type StompSubscription } from "@stomp/stompjs";

import type { WsTicketResponse } from "@/lib/types/auth";
import type { ConnectionStatus } from "@/lib/types/realtime";

type MessageHandler<T> = (payload: T) => void;
type StatusListener = (status: ConnectionStatus) => void;

type SubscriptionEntry = {
  destination: string;
  handler: (payload: unknown) => void;
  stompSub: StompSubscription | null;
};

const RECONNECT_DELAY_MS = 5_000;
const HEARTBEAT_MS = 10_000;

let client: Client | null = null;
let currentStatus: ConnectionStatus = "disconnected";
let nextSubscriptionId = 1;

const subscriptions = new Map<number, SubscriptionEntry>();
const statusListeners = new Set<StatusListener>();

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function setStatus(next: ConnectionStatus): void {
  if (currentStatus === next) return;
  currentStatus = next;
  for (const listener of statusListeners) {
    listener(next);
  }
}

function parseJsonSafely(raw: string): { ok: true; value: unknown } | { ok: false } {
  if (!raw) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false };
  }
}

function attachSubscription(activeClient: Client, entry: SubscriptionEntry): void {
  entry.stompSub?.unsubscribe();
  entry.stompSub = activeClient.subscribe(entry.destination, (frame: IMessage) => {
    const parsed = parseJsonSafely(frame.body);
    if (parsed.ok) {
      entry.handler(parsed.value);
    }
  });
}

function clearSubscriptions(): void {
  for (const entry of subscriptions.values()) {
    entry.stompSub = null;
  }
}

/**
 * Fetches a short-lived (60 s) WebSocket ticket from the Next.js route handler without storing it.
 * Guests (401) connect anonymously so public availability topics still work.
 */
async function fetchConnectHeaders(): Promise<Record<string, string>> {
  try {
    const response = await fetch("/api/auth/ws-ticket", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!response.ok) {
      return {};
    }
    const data = (await response.json()) as Partial<WsTicketResponse>;
    if (typeof data.ticket === "string" && data.ticket.length > 0) {
      return { Authorization: `Bearer ${data.ticket}` };
    }
  } catch {
    // Fall back to anonymous connection when the ticket endpoint cannot be reached.
  }
  return {};
}

function getOrCreateClient(): Client | null {
  if (!isBrowser()) return null;
  if (client) return client;

  const brokerURL = process.env.NEXT_PUBLIC_WS_URL;
  if (!brokerURL) {
    setStatus("disconnected");
    return null;
  }

  const stompClient = new Client({
    brokerURL,
    reconnectDelay: RECONNECT_DELAY_MS,
    heartbeatIncoming: HEARTBEAT_MS,
    heartbeatOutgoing: HEARTBEAT_MS,
    debug: () => {
      // Silence STOMP frame logs so credentials or private payloads are never written to console.
    },
    beforeConnect: async () => {
      setStatus("connecting");
      stompClient.connectHeaders = await fetchConnectHeaders();
    },
    onConnect: () => {
      // Drop the short-lived ticket from headers as soon as the handshake finishes.
      stompClient.connectHeaders = {};
      setStatus("connected");
      for (const entry of subscriptions.values()) {
        attachSubscription(stompClient, entry);
      }
    },
    onDisconnect: () => {
      stompClient.connectHeaders = {};
      clearSubscriptions();
      setStatus("disconnected");
    },
    onWebSocketClose: () => {
      stompClient.connectHeaders = {};
      clearSubscriptions();
      setStatus(stompClient.active ? "connecting" : "disconnected");
    },
    onStompError: () => {
      stompClient.connectHeaders = {};
      if (!stompClient.active) {
        setStatus("disconnected");
      }
    },
  });

  client = stompClient;
  return stompClient;
}

/** Ensures the shared per-tab STOMP client is created and active. */
export function ensureConnected(): void {
  const stompClient = getOrCreateClient();
  if (!stompClient) return;
  if (!stompClient.active) {
    setStatus("connecting");
    stompClient.activate();
  }
}

/** Subscribes to a STOMP destination and automatically re-subscribes after reconnects. */
export function subscribe<T>(destination: string, handler: MessageHandler<T>): () => void {
  if (!isBrowser()) {
    return () => {};
  }

  const id = nextSubscriptionId++;
  const entry: SubscriptionEntry = {
    destination,
    handler: handler as (payload: unknown) => void,
    stompSub: null,
  };
  subscriptions.set(id, entry);

  ensureConnected();
  if (client?.connected) {
    attachSubscription(client, entry);
  }

  return () => {
    const existing = subscriptions.get(id);
    if (!existing) return;
    subscriptions.delete(id);
    try {
      existing.stompSub?.unsubscribe();
    } catch {
      // Ignore errors if the underlying WebSocket already closed.
    }
    existing.stompSub = null;
  };
}

/** Publishes a JSON payload to a STOMP application destination when connected. */
export function publish(destination: string, body: unknown): boolean {
  if (!isBrowser() || !client?.connected) {
    return false;
  }
  client.publish({
    destination,
    body: JSON.stringify(body),
  });
  return true;
}

/** Subscribes to live connection status changes; immediately emits the current status. */
export function onStatus(listener: StatusListener): () => void {
  if (!isBrowser()) {
    return () => {};
  }
  statusListeners.add(listener);
  listener(currentStatus);
  return () => {
    statusListeners.delete(listener);
  };
}

export function getConnectionStatus(): ConnectionStatus {
  return currentStatus;
}
