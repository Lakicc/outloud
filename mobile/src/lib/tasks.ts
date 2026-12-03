import { sanitizeTask } from "@shared/data";
import { completeIn, createTasks, mergeIn, undoCompletionIn, type Completion } from "@shared/task-ops";
import type { ParsedTask, Task } from "@shared/types";
import { persisted } from "./persisted";

const store = persisted<Task[]>("outloud.tasks.v1", [], (raw) =>
  Array.isArray(raw) ? raw.map(sanitizeTask).filter((t): t is Task => t !== null) : [],
);

export const useTasks = store.use;
export const useTasksReady = store.useReady;
export const getTasks = store.get;
export const loadTasks = store.load;

export function addTasks(parsed: ParsedTask[]): Task[] {
  const created = createTasks(parsed);
  store.set([...created, ...store.get()]);
  return created;
}

export function updateTask(id: string, patch: Partial<Omit<Task, "id">>) {
  store.set(store.get().map((t) => (t.id === id ? { ...t, ...patch } : t)));
}

export function removeTask(id: string) {
  store.set(store.get().filter((t) => t.id !== id));
}

export function restoreTask(task: Task) {
  if (store.get().some((t) => t.id === task.id)) return;
  store.set([task, ...store.get()]);
}

export function completeTask(id: string): Completion | null {
  const result = completeIn(store.get(), id);
  if (!result) return null;
  store.set(result.tasks);
  return result.completion;
}

export function undoCompletion(completion: Completion) {
  store.set(undoCompletionIn(store.get(), completion));
}

export function replaceTasks(next: Task[]) {
  store.set(next);
}

export function mergeTasks(incoming: Task[]): number {
  const merged = mergeIn(store.get(), incoming);
  store.set(merged.tasks);
  return merged.added;
}
