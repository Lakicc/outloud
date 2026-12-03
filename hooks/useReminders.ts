"use client";

import { useEffect, useRef } from "react";
import { dueReminders, showSystemNotification } from "@/lib/reminders";
import { getTasks, updateTask } from "@/lib/tasks-store";
import type { Task } from "@/lib/types";

/**
 * Checks for due tasks while the app is open. Each reminder fires once per due time.
 * `onFire` runs for the in-app prompt; a system notification is added when the tab is hidden.
 */
export function useReminders(enabled: boolean, onFire: (task: Task) => void) {
  const callback = useRef(onFire);

  useEffect(() => {
    callback.current = onFire;
  }, [onFire]);

  useEffect(() => {
    if (!enabled) return;

    const check = () => {
      const now = Date.now();
      for (const task of dueReminders(getTasks(), now)) {
        updateTask(task.id, { remindedFor: task.due ?? undefined });
        if (document.hidden || !document.hasFocus()) void showSystemNotification(task, now);
        callback.current(task);
      }
    };

    check();
    const id = window.setInterval(check, 15_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [enabled]);
}
