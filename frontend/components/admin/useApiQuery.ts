"use client";

import { useCallback, useEffect, useState } from "react";

import { errorMessage } from "@/components/admin/labels";
import { api } from "@/lib/api";

type Result<T> = { key: string; data?: T; error?: string };

export type ApiQuery<T> = {
  /** Latest data. While a new request runs, the previous data stays visible. */
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload: () => void;
};

/** GETs `path` through the proxy and re-runs whenever the path changes or reload() is called. */
export function useApiQuery<T>(path: string, fallbackError: string): ApiQuery<T> {
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const key = `${path}#${reloadCount}`;

  useEffect(() => {
    let active = true;
    api.get<T>(path).then(
      (data) => {
        if (active) setResult({ key, data });
      },
      (failure: unknown) => {
        if (active) setResult((previous) => ({ key, data: previous?.data, error: errorMessage(failure, fallbackError) }));
      },
    );
    return () => {
      active = false;
    };
  }, [path, key, fallbackError]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);
  const loading = result?.key !== key;

  return {
    data: result?.data,
    error: loading ? null : (result?.error ?? null),
    loading,
    reload,
  };
}
