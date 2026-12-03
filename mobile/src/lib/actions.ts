import { dueLabel } from "@shared/format";
import type { Task } from "@shared/types";
import * as haptics from "./haptics";
import { completeTask, removeTask, restoreTask, undoCompletion, updateTask } from "./tasks";
import { showToast } from "./toast";

/** List actions with their Undo, shared by the list, the detail screen and reminders. */

export function toggle(task: Task) {
  if (task.done) {
    haptics.tap();
    updateTask(task.id, { done: false });
    return;
  }
  const result = completeTask(task.id);
  if (!result) return;
  haptics.success();
  const next = result.next?.due != null ? dueLabel(result.next, Date.now()) : null;
  showToast({
    lead: "Completed",
    title: task.title,
    detail: next ? `next ${next.toLowerCase()}` : undefined,
    actions: [{ label: "Undo", run: () => undoCompletion(result) }],
  });
}

export function remove(task: Task) {
  haptics.tap();
  removeTask(task.id);
  showToast({ lead: "Deleted", title: task.title, actions: [{ label: "Undo", run: () => restoreTask(task) }] });
}

export function snooze(task: Task, at: number) {
  haptics.tap();
  const before = { due: task.due, hasTime: task.hasTime };
  updateTask(task.id, { due: at, hasTime: true });
  showToast({
    lead: "Snoozed",
    title: task.title,
    detail: dueLabel({ due: at, hasTime: true }, Date.now()) ?? undefined,
    actions: [{ label: "Undo", run: () => updateTask(task.id, before) }],
  });
}
