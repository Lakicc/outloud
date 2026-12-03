import { newId } from "./id";
import type { Priority, Repeat, Subtask, Task } from "./types";

export interface Backup {
  app: "outloud";
  version: 1;
  exportedAt: string;
  tasks: Task[];
}

export function createBackup(tasks: Task[]): Backup {
  return { app: "outloud", version: 1, exportedAt: new Date().toISOString(), tasks };
}

export function backupFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `outloud-backup-${y}-${m}-${d}.json`;
}

/** Saves the backup as a JSON file through the browser's download flow. */
export function downloadBackup(tasks: Task[]) {
  const blob = new Blob([JSON.stringify(createBackup(tasks), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = backupFileName();
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const PRIORITIES: Priority[] = ["high", "normal", "low"];
const FREQS = ["daily", "weekly", "monthly", "yearly"];

function sanitizeRepeat(raw: unknown): Repeat | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.freq !== "string" || !FREQS.includes(r.freq)) return null;
  const interval = typeof r.interval === "number" && r.interval >= 1 ? Math.floor(r.interval) : 1;
  const weekdays = Array.isArray(r.weekdays)
    ? r.weekdays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
    : undefined;
  return {
    freq: r.freq as Repeat["freq"],
    interval,
    ...(weekdays && weekdays.length ? { weekdays } : {}),
  };
}

function sanitizeSubtasks(raw: unknown): Subtask[] {
  if (!Array.isArray(raw)) return [];
  const out: Subtask[] = [];
  for (const item of raw.slice(0, 50)) {
    if (!item || typeof item !== "object") continue;
    const s = item as Record<string, unknown>;
    if (typeof s.title !== "string" || !s.title.trim()) continue;
    out.push({
      id: typeof s.id === "string" && s.id ? s.id : newId(),
      title: s.title.trim().slice(0, 200),
      done: s.done === true,
    });
  }
  return out;
}

/** Validates one task from a backup file. Returns null when it is unusable. */
export function sanitizeTask(raw: unknown): Task | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || !r.id) return null;
  if (typeof r.title !== "string" || !r.title.trim()) return null;

  const due = typeof r.due === "number" && Number.isFinite(r.due) ? r.due : null;
  const repeat = sanitizeRepeat(r.repeat);
  const notes = typeof r.notes === "string" ? r.notes.trim().slice(0, 2000) : "";
  const subtasks = sanitizeSubtasks(r.subtasks);

  return {
    id: r.id,
    title: r.title.trim().slice(0, 300),
    due,
    hasTime: due !== null && r.hasTime === true,
    priority: PRIORITIES.includes(r.priority as Priority) ? (r.priority as Priority) : "normal",
    tags: Array.isArray(r.tags)
      ? r.tags.filter((t): t is string => typeof t === "string" && t.length > 0).slice(0, 20)
      : [],
    done: r.done === true,
    createdAt: typeof r.createdAt === "number" ? r.createdAt : Date.now(),
    ...(notes ? { notes } : {}),
    ...(subtasks.length ? { subtasks } : {}),
    ...(repeat ? { repeat } : {}),
  };
}

export type ParseResult = { ok: true; tasks: Task[]; skipped: number } | { ok: false; error: string };

/** Reads a backup file's text. Accepts an Outloud backup or a bare array of tasks. */
export function parseBackup(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }

  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { tasks?: unknown }).tasks)
      ? (data as { tasks: unknown[] }).tasks
      : null;
  if (!list) return { ok: false, error: "That file doesn't look like an Outloud backup." };

  const tasks = list.map(sanitizeTask).filter((t): t is Task => t !== null);
  return { ok: true, tasks, skipped: list.length - tasks.length };
}
