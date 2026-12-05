"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useStomp } from "@/hooks/live/useStomp";
import { api } from "@/lib/api";
import type { ConnectionStatus, NotificationDto } from "@/lib/types/realtime";

type NotificationPage = {
  items: NotificationDto[];
};

type UnreadCountResponse = {
  count: number;
};

export type UseNotificationsResult = {
  items: NotificationDto[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  toasts: NotificationDto[];
  connection: ConnectionStatus;
  dismissToast: (id: number) => void;
  markRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
  refresh: () => Promise<void>;
};

const TOAST_TTL_MS = 6_000;
const MAX_TOASTS = 3;

async function fetchNotificationsData(): Promise<{
  items: NotificationDto[];
  unreadCount: number;
}> {
  const [page, unread] = await Promise.all([
    api.get<NotificationPage>("/notifications?page=0&size=20"),
    api.get<UnreadCountResponse>("/notifications/unread-count"),
  ]);
  return {
    items: page.items ?? [],
    unreadCount: unread.count ?? 0,
  };
}

/**
 * Loads persisted notifications via REST, then receives live user pushes on
 * /user/queue/notifications (RT-04) and manages ephemeral 6-second toasts.
 */
export function useNotifications(): UseNotificationsResult {
  const { status: connection, subscribe } = useStomp();
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<NotificationDto[]>([]);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: number) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const data = await fetchNotificationsData();
      setItems(data.items);
      setUnreadCount(data.unreadCount);
    } catch {
      setError("Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchNotificationsData()
      .then((data) => {
        if (!active) return;
        setItems(data.items);
        setUnreadCount(data.unreadCount);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError("Could not load notifications.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  useEffect(() => {
    return subscribe<NotificationDto>("/user/queue/notifications", (incoming) => {
      setItems((prev) => {
        if (prev.some((n) => n.id === incoming.id)) return prev;
        return [incoming, ...prev].slice(0, 50);
      });
      if (!incoming.read) {
        setUnreadCount((count) => count + 1);
      }
      setToasts((prev) => {
        if (prev.some((n) => n.id === incoming.id)) return prev;
        return [...prev, incoming].slice(-MAX_TOASTS);
      });
      const existing = timersRef.current.get(incoming.id);
      if (existing) clearTimeout(existing);
      timersRef.current.set(
        incoming.id,
        setTimeout(() => {
          timersRef.current.delete(incoming.id);
          setToasts((prev) => prev.filter((item) => item.id !== incoming.id));
        }, TOAST_TTL_MS),
      );
    });
  }, [subscribe]);

  const markRead = useCallback(async (id: number) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
    setUnreadCount((count) => Math.max(0, count - 1));
    try {
      await api.post<NotificationDto>(`/notifications/${id}/read`);
    } catch {
      void refresh();
    }
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    setUnreadCount(0);
    try {
      await api.post<void>("/notifications/read-all");
    } catch {
      void refresh();
    }
  }, [refresh]);

  return {
    items,
    unreadCount,
    loading,
    error,
    toasts,
    connection,
    dismissToast,
    markRead,
    markAllRead,
    refresh,
  };
}
