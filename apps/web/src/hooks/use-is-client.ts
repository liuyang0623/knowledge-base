"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * true after hydration on the client, false during SSR — without a
 * `useEffect(() => setMounted(true))` (react-hooks/set-state-in-effect).
 * Use before touching `document` (e.g. createPortal).
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
