"use client";

import { ApiError } from "@kb/api-client";
import type { SearchHit } from "@kb/shared";
import { toast } from "@/components/ui/message-toast";
import { useKeyedResource } from "@/hooks/use-keyed-resource";
import { api } from "@/lib/api";

type UseSpaceSearchOptions = {
  debounceMs?: number;
};

/** Separator that cannot appear in a uuid, so key → (spaceId, query) is unambiguous. */
const SEP = "\u0000";

/**
 * Debounced space-scoped page search. Empty query → no request / empty results.
 * Stale responses are ignored; previous results stay visible while the next query loads.
 */
export function useSpaceSearch(
  spaceId: string | null,
  query: string,
  options?: UseSpaceSearchOptions,
) {
  const trimmed = query.trim();
  const { data, loading } = useKeyedResource<SearchHit[]>(
    spaceId && trimmed ? `${spaceId}${SEP}${trimmed}` : null,
    async (key) => {
      const [id, q] = key.split(SEP) as [string, string];
      return (await api.listSpaceSearch(id, q)).results;
    },
    {
      delayMs: options?.debounceMs ?? 300,
      keepPrevious: true,
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message || "搜索失败" : "搜索失败"),
    },
  );
  return { results: data ?? [], loading };
}
