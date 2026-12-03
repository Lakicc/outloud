import type { Task } from "./types";

/** When things should happen: reminder times and snooze targets. Used by the web and phone apps. */

/** Tasks with a date but no time remind at 9:00 that morning. */
const ALL_DAY_HOUR = 9;
/** Don't fire reminders for things that came due more than this long ago. */
const MAX_AGE = 12 * 60 * 60 * 1000;

/** When a reminder should fire for this task, or null if it should not. */
export function reminderTime(task: Task): number | null {
  if (task.done || task.due == null) return null;
  if (task.hasTime) return task.due;
  const d = new Date(task.due);
  d.setHours(ALL_DAY_HOUR, 0, 0, 0);
  return d.getTime();
}

export type SnoozeKind = "hour" | "tonight" | "tomorrow";

export interface SnoozeOption {
  kind: SnoozeKind;
  label: string;
  at: number;
}

const TONIGHT_HOUR = 20;
const TOMORROW_HOUR = 9;

/**
 * Where a snoozed task lands: in an hour, this evening at 8 PM, or tomorrow at 9 AM.
 * "Tonight" is left out once it would be less than two hours away.
 */
export function snoozeOptions(now: number): SnoozeOption[] {
  const tonight = new Date(now);
  tonight.setHours(TONIGHT_HOUR, 0, 0, 0);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(TOMORROW_HOUR, 0, 0, 0);

  const options: SnoozeOption[] = [{ kind: "hour", label: "1 hour", at: now + 60 * 60_000 }];
  if (tonight.getTime() - now >= 2 * 60 * 60_000) options.push({ kind: "tonight", label: "Tonight", at: tonight.getTime() });
  options.push({ kind: "tomorrow", label: "Tomorrow", at: tomorrow.getTime() });
  return options;
}

/** Tasks whose reminder has just come due and has not fired yet. */
export function dueReminders(tasks: Task[], now: number): Task[] {
  return tasks.filter((t) => {
    const at = reminderTime(t);
    return at !== null && at <= now && now - at <= MAX_AGE && t.remindedFor !== t.due;
  });
}
