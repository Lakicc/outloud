import { describeRepeat } from "./recur";
import type { ParsedTask, Task } from "./types";

const DAY = 86_400_000;

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function dayDiff(due: number, now: number): number {
  return Math.round((startOfDay(due) - startOfDay(now)) / DAY);
}

export function timeLabel(due: number): string {
  return new Date(due).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function dayLabel(due: number, now: number): string {
  const diff = dayDiff(due, now);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return new Date(due).toLocaleDateString([], { weekday: "long" });
  return new Date(due).toLocaleDateString([], { month: "short", day: "numeric" });
}

/** "Tomorrow · 3:00 PM", "Friday", or null when there is no date. */
export function dueLabel(task: Pick<ParsedTask, "due" | "hasTime">, now: number): string | null {
  if (task.due == null) return null;
  const day = dayLabel(task.due, now);
  return task.hasTime ? `${day} · ${timeLabel(task.due)}` : day;
}

/** "Thursday, December 3, 2026" */
export function fullDate(due: number): string {
  return new Date(due).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

/** "Today", "In 3 days", "2 days ago". */
export function relativeDay(due: number, now: number): string {
  const diff = dayDiff(due, now);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1) return `In ${diff} days`;
  return `${-diff} days ago`;
}

export type Group = "overdue" | "today" | "upcoming" | "someday" | "done";

export const GROUP_TITLES: Record<Group, string> = {
  overdue: "Overdue",
  today: "Today",
  upcoming: "Upcoming",
  someday: "No date",
  done: "Completed",
};

export const GROUP_ORDER: Group[] = ["overdue", "today", "upcoming", "someday", "done"];

export function groupOf(task: Task, now: number): Group {
  if (task.done) return "done";
  if (task.due == null) return "someday";
  const diff = dayDiff(task.due, now);
  if (diff < 0) return "overdue";
  if (diff === 0) return task.hasTime && task.due < now ? "overdue" : "today";
  return "upcoming";
}

export function sortTasks(a: Task, b: Task): number {
  if (a.due != null && b.due != null && a.due !== b.due) return a.due - b.due;
  if (a.due != null && b.due == null) return -1;
  if (a.due == null && b.due != null) return 1;
  return b.createdAt - a.createdAt;
}

export interface Focus {
  overdue: number;
  /** Open tasks due today (not overdue). */
  today: number;
  /** Tasks due today that are already done. */
  doneToday: number;
  /** What to do next: the oldest overdue task, otherwise the earliest one today. */
  next: Task | null;
}

/** The numbers behind the "Today" card. */
export function focusSummary(tasks: Task[], now: number): Focus {
  const overdue: Task[] = [];
  const today: Task[] = [];
  let doneToday = 0;
  for (const task of tasks) {
    if (task.done) {
      if (task.due != null && dayDiff(task.due, now) === 0) doneToday += 1;
      continue;
    }
    const group = groupOf(task, now);
    if (group === "overdue") overdue.push(task);
    else if (group === "today") today.push(task);
  }
  overdue.sort(sortTasks);
  today.sort(sortTasks);
  return { overdue: overdue.length, today: today.length, doneToday, next: overdue[0] ?? today[0] ?? null };
}

/** Big label on the right of a row. */
export function rightLabel(task: Task, now: number): string {
  if (task.due == null) return "";
  if (task.hasTime) return timeLabel(task.due);
  return dayLabel(task.due, now);
}

/** The parts of the secondary line, without tags (tags are rendered as buttons). */
export function subtitleParts(task: Task, now: number): string[] {
  const parts: string[] = [];
  if (task.due != null && task.hasTime) parts.push(dayLabel(task.due, now));
  if (task.repeat) parts.push(describeRepeat(task.repeat));
  if (task.priority === "high") parts.push("High priority");
  if (task.priority === "low") parts.push("Low priority");
  return parts;
}

/** Small secondary line under the title, as plain text. */
export function subtitle(task: Task, now: number): string {
  const parts = [...subtitleParts(task, now), ...task.tags.map((t) => `#${t}`)];
  return parts.length ? parts.join(" · ") : "Inbox";
}

export function greeting(now: number): string {
  const hour = new Date(now).getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

/** Plain text with checkboxes, ready for a chat, a note or an email. */
export function shareText(tasks: Task[], now: number, heading = "To do"): string {
  const lines = [heading];
  for (const task of tasks) {
    const parts = [dueLabel(task, now), task.repeat ? describeRepeat(task.repeat) : null].filter(Boolean);
    lines.push(`- [${task.done ? "x" : " "}] ${task.title}${parts.length ? ` — ${parts.join(" · ")}` : ""}`);
    if (task.notes) lines.push(`  ${task.notes.replace(/\s*\n\s*/g, " ")}`);
    for (const sub of task.subtasks ?? []) lines.push(`  - [${sub.done ? "x" : " "}] ${sub.title}`);
  }
  return lines.join("\n");
}
