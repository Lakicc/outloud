"use client";

import { useEffect } from "react";
import { syncPush } from "@/lib/push-client";
import type { Task } from "@/lib/types";

/** While background reminders are on, keeps the server's copy of this device's reminders current. */
export function usePushSync(enabled: boolean, tasks: Task[]) {
  useEffect(() => {
    if (!enabled) return;
    const id = window.setTimeout(() => void syncPush(tasks), 1500);
    return () => window.clearTimeout(id);
  }, [enabled, tasks]);
}
