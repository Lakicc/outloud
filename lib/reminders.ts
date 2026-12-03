"use client";

import { useSyncExternalStore } from "react";
import { dueLabel } from "./format";
import type { Task } from "./types";

export { dueReminders, reminderTime, snoozeOptions, type SnoozeKind, type SnoozeOption } from "./schedule";

export type ReminderPermission = "unsupported" | "default" | "granted" | "denied";

function readPermission(): ReminderPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

function subscribe(callback: () => void) {
  window.addEventListener("focus", callback);
  document.addEventListener("visibilitychange", callback);
  return () => {
    window.removeEventListener("focus", callback);
    document.removeEventListener("visibilitychange", callback);
  };
}

export function useNotificationPermission(): ReminderPermission {
  return useSyncExternalStore(subscribe, readPermission, () => "unsupported");
}

export async function requestNotificationPermission(): Promise<ReminderPermission> {
  if (readPermission() === "unsupported") return "unsupported";
  try {
    await Notification.requestPermission();
  } catch {
    /* some browsers throw when the prompt is dismissed */
  }
  return readPermission();
}

/** Shows a system notification (through the service worker when there is one). */
export async function showSystemNotification(task: Task, now: number) {
  if (readPermission() !== "granted") return;
  const options: NotificationOptions = {
    body: dueLabel(task, now) ?? "Due now",
    tag: task.id,
    icon: "/icons/192",
  };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) {
      await registration.showNotification(task.title, options);
      return;
    }
  } catch {
    /* fall through to the page notification */
  }
  try {
    new Notification(task.title, options);
  } catch {
    /* some mobile browsers only allow the service worker path */
  }
}
