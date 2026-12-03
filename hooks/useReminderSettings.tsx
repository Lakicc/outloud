"use client";

import { useCallback } from "react";
import { usePushSync } from "@/hooks/usePushSync";
import { useReminders } from "@/hooks/useReminders";
import type { ShowToast } from "@/hooks/useToast";
import { setPref, usePrefs } from "@/lib/prefs";
import { disablePush, enablePush } from "@/lib/push-client";
import { requestNotificationPermission, snoozeOptions, useNotificationPermission } from "@/lib/reminders";
import { getTasks } from "@/lib/tasks-store";
import type { Task } from "@/lib/types";

/** Reminders while the app is open, and the optional ones pushed from the server. */
export function useReminderSettings({
  tasks,
  showToast,
  toggle: handleToggle,
  snooze,
}: {
  tasks: Task[];
  showToast: ShowToast;
  toggle: (task: Task) => void;
  snooze: (task: Task, at: number) => void;
}) {
  const prefs = usePrefs();
  const permission = useNotificationPermission();

  const onReminder = useCallback(
    (task: Task) => {
      const options = snoozeOptions(Date.now());
      const later = options.find((o) => o.kind === "hour");
      const tomorrow = options.find((o) => o.kind === "tomorrow");
      showToast(
        <>
          <span className="opacity-60">Reminder · </span>
          <span className="font-semibold">{task.title}</span>
        </>,
        [
          { label: "Done", run: () => handleToggle(task) },
          ...(later ? [{ label: "In 1 hour", run: () => snooze(task, later.at) }] : []),
          ...(tomorrow ? [{ label: "Tomorrow", run: () => snooze(task, tomorrow.at) }] : []),
        ],
        15_000,
      );
    },
    [handleToggle, showToast, snooze],
  );
  useReminders(prefs.reminders, onReminder);

  const toggleReminders = useCallback(async () => {
    if (prefs.reminders) {
      setPref("reminders", false);
      return;
    }
    setPref("reminders", true);
    if (permission === "default") await requestNotificationPermission();
  }, [prefs.reminders, permission]);

  /** Background reminders: the server pushes them to this device even when the app is closed. */
  const togglePush = useCallback(async () => {
    if (prefs.push) {
      setPref("push", false);
      await disablePush();
      showToast("Background reminders are off on this device");
      return;
    }
    const result = await enablePush(getTasks());
    if (result.ok) {
      setPref("push", true);
      showToast("Background reminders are on for this device");
      return;
    }
    showToast(
      result.reason === "denied"
        ? "Notifications are blocked. Allow them in your browser's site settings."
        : result.reason === "unsupported"
          ? "This browser can't receive background reminders."
          : "Couldn't turn on background reminders. Try again in a moment.",
      [],
      7000,
    );
  }, [prefs.push, showToast]);
  usePushSync(prefs.push, tasks);

  return { permission, toggleReminders, togglePush };
}
