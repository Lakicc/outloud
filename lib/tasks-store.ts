"use client";

import { useSyncExternalStore } from "react";
import { readSaved } from "./saved";
import { completeIn, createTasks, mergeIn, undoCompletionIn, type Completion } from "./task-ops";
import type { ParsedTask, Task } from "./types";

export type { Completion };

const KEY = "outloud.tasks.v1";
const EMPTY: Task[] = [];

let tasks: Task[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = readSaved(window.localStorage, KEY);
    if (raw) tasks = JSON.parse(raw) as Task[];
  } catch {
    tasks = EMPTY;
  }
}

function commit(next: Task[]) {
  tasks = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);

  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    try {
      tasks = e.newValue ? (JSON.parse(e.newValue) as Task[]) : EMPTY;
      listeners.forEach((l) => l());
    } catch {
      /* ignore malformed data from other tabs */
    }
  };
  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  load();
  return tasks;
}

function getServerSnapshot() {
  return EMPTY;
}

export function useTasks(): Task[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function addTasks(parsed: ParsedTask[]): Task[] {
  load();
  const created = createTasks(parsed);
  commit([...created, ...tasks]);
  return created;
}

export function updateTask(id: string, patch: Partial<Omit<Task, "id">>) {
  load();
  commit(tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)));
}

export function removeTask(id: string) {
  load();
  commit(tasks.filter((t) => t.id !== id));
}

export function removeTasks(ids: string[]) {
  load();
  const drop = new Set(ids);
  commit(tasks.filter((t) => !drop.has(t.id)));
}

export function restoreTask(task: Task) {
  load();
  if (tasks.some((t) => t.id === task.id)) return;
  commit([task, ...tasks]);
}

/** Marks a task done. A repeating task also gets its next occurrence. */
export function completeTask(id: string): Completion | null {
  load();
  const result = completeIn(tasks, id);
  if (!result) return null;
  commit(result.tasks);
  return result.completion;
}

export function reopenTask(id: string) {
  load();
  commit(tasks.map((t) => (t.id === id ? { ...t, done: false } : t)));
}

/** Reverses `completeTask`. */
export function undoCompletion(completion: Completion) {
  load();
  commit(undoCompletionIn(tasks, completion));
}

export function clearDone() {
  load();
  commit(tasks.filter((t) => !t.done));
}

export function getTasks(): Task[] {
  load();
  return tasks;
}

/** Replaces everything. Returns the previous list so the caller can offer undo. */
export function replaceTasks(next: Task[]): Task[] {
  load();
  const previous = tasks;
  commit(next);
  return previous;
}

/** Adds imported tasks, skipping ids that already exist. Returns how many were new. */
export function mergeTasks(incoming: Task[]): { previous: Task[]; added: number } {
  load();
  const previous = tasks;
  const merged = mergeIn(tasks, incoming);
  commit(merged.tasks);
  return { previous, added: merged.added };
}
