import { newId } from "./id";
import { nextOccurrence } from "./recur";
import type { ParsedTask, Task } from "./types";

/** The rules for changing a task list, shared by the web app and the phone app. */

/** A copy without preview-only fields. */
function toStored(p: ParsedTask): Omit<ParsedTask, "checklist"> {
  const { ambiguousTime: _ambiguous, checklist: _checklist, ...rest } = p;
  void _ambiguous;
  void _checklist;
  return rest;
}

export function createTasks(parsed: ParsedTask[], createdAt: number = Date.now()): Task[] {
  return parsed.map((p) => ({
    ...toStored(p),
    id: newId(),
    done: false,
    createdAt,
    ...(p.checklist?.length
      ? { subtasks: p.checklist.map((title) => ({ id: newId(), title, done: false })) }
      : {}),
  }));
}

export interface Completion {
  completed: Task;
  /** The next occurrence, when the task repeats. */
  next: Task | null;
}

/** Marks a task done. A repeating task also gets its next occurrence. */
export function completeIn(
  tasks: Task[],
  id: string,
  now: number = Date.now(),
): { tasks: Task[]; completion: Completion } | null {
  const task = tasks.find((t) => t.id === id);
  if (!task) return null;

  const completed: Task = { ...task, done: true };
  let next: Task | null = null;

  if (task.repeat && task.due != null) {
    next = {
      ...task,
      id: newId(),
      done: false,
      createdAt: now,
      due: nextOccurrence(task.due, task.repeat, Math.max(task.due, now)),
      remindedFor: undefined,
      // A repeating checklist starts unticked each time.
      ...(task.subtasks ? { subtasks: task.subtasks.map((s) => ({ ...s, id: newId(), done: false })) } : {}),
    };
  }

  return {
    tasks: [...(next ? [next] : []), ...tasks.map((t) => (t.id === id ? completed : t))],
    completion: { completed, next },
  };
}

/** Reverses `completeIn`. */
export function undoCompletionIn(tasks: Task[], { completed, next }: Completion): Task[] {
  return tasks
    .filter((t) => !next || t.id !== next.id)
    .map((t) => (t.id === completed.id ? { ...t, done: false } : t));
}

/** Adds imported tasks, skipping ids that already exist. */
export function mergeIn(tasks: Task[], incoming: Task[]): { tasks: Task[]; added: number } {
  const known = new Set(tasks.map((t) => t.id));
  const fresh = incoming.filter((t) => !known.has(t.id));
  return { tasks: [...fresh, ...tasks], added: fresh.length };
}
