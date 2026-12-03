"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** False on the server and during hydration, true afterwards. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function subscribeMinute(callback: () => void) {
  const id = window.setInterval(callback, 30_000);
  return () => window.clearInterval(id);
}

const minute = () => Math.floor(Date.now() / 60_000) * 60_000;

/** Current time, rounded down to the minute. Null until hydrated. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribeMinute, minute, () => null);
}
