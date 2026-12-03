"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@kb/api-client";
import type { SearchHit } from "@kb/shared";

import { toast } from "@/components/ui/message-toast";
import { api } from "@/lib/api";

type UseSpaceSearchOptions = {
  debounceMs?: number;
};

/**
 * Debounced space-scoped page search. Empty query → no request / empty results.
 * Stale responses are ignored via a monotonic request id.
 */
export function useSpaceSearch(
  spaceId: string | null,
  query: string,
  options?: UseSpaceSearchOptions,
) {
  const debounceMs = options?.debounceMs ?? 300;
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!spaceId) {
      setResults([]);
      setLoading(false);
      return;
    }

    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      void (async () => {
        try {
          const res = await api.listSpaceSearch(spaceId, trimmed);
          if (cancelled) return;
          setResults(res.results);
        } catch (err) {
          if (cancelled) return;
          setResults([]);
          toast.error(
            err instanceof ApiError
              ? err.message || "搜索失败"
              : "搜索失败",
          );
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    }, debounceMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [spaceId, query, debounceMs]);

  return { results, loading };
}
