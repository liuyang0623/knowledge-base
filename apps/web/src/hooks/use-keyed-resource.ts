"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

type Options = {
  /** Called once per failed request (e.g. toast). Data for that key becomes undefined. */
  onError?: (err: unknown) => void;
  /** Debounce before fetching a new key (e.g. search input). */
  delayMs?: number;
  /** Keep showing the last result while the next key loads (e.g. search-as-you-type). */
  keepPrevious?: boolean;
};

/**
 * Fetch data for a string `key` (null = nothing to fetch). `loading` and `data` are
 * derived from whether the result for the current key has arrived, so the effect never
 * calls setState synchronously (react-hooks/set-state-in-effect). Stale responses for an
 * old key are ignored. To refetch the same thing, change the key (e.g. append an epoch).
 */
export function useKeyedResource<T>(
  key: string | null,
  fetcher: (key: string) => Promise<T>,
  options: Options = {},
) {
  const { delayMs = 0, keepPrevious = false } = options;
  const [state, setState] = useState<{ key: string | null; data: T | undefined }>({
    key: null,
    data: undefined,
  });

  // Latest callbacks without re-running the fetch effect when they change identity.
  const fetcherRef = useRef(fetcher);
  const onErrorRef = useRef(options.onError);
  useLayoutEffect(() => {
    fetcherRef.current = fetcher;
    onErrorRef.current = options.onError;
  });

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const data = await fetcherRef.current(key);
          if (!cancelled) setState({ key, data });
        } catch (err) {
          if (cancelled) return;
          setState({ key, data: undefined });
          onErrorRef.current?.(err);
        }
      })();
    }, delayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, delayMs]);

  const ready = key !== null && state.key === key;
  const data = key === null ? undefined : ready || keepPrevious ? state.data : undefined;

  /** Replace the data for the current key (e.g. after a successful write). */
  const mutate = useCallback(
    (next: T) => {
      if (key !== null) setState({ key, data: next });
    },
    [key],
  );

  return { data, loading: key !== null && !ready, mutate };
}
