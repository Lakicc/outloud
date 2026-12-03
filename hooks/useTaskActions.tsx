"use client";

import { useCallback } from "react";
import type { ShowToast } from "@/hooks/useToast";
import { dueLabel } from "@/lib/format";
import { clearDone, completeTask, removeTask, reopenTask, restoreTask, undoCompletion, updateTask } from "@/lib/tasks-store";
import type { Task } from "@/lib/types";

/** Changes to tasks already on the list, each with a way to undo it. */
export function useTaskActions(tasks: Task[], showToast: ShowToast) {
  const handleToggle = useCallback(
    (task: Task) => {
      if (task.done) {
        reopenTask(task.id);
        return;
      }
      const result = completeTask(task.id);
      if (!result) return;
      const next = result.next?.due != null ? dueLabel(result.next, Date.now()) : null;
      showToast(
        <>
          Completed <span className="font-semibold">{task.title}</span>
          {next && <span className="opacity-60"> · next {next.toLowerCase()}</span>}
        </>,
        [{ label: "Undo", run: () => undoCompletion(result) }],
      );
    },
    [showToast],
  );

  const handleRemove = useCallback(
    (task: Task) => {
      removeTask(task.id);
      showToast(
        <>
          Deleted <span className="font-semibold">{task.title}</span>
        </>,
        [{ label: "Undo", run: () => restoreTask(task) }],
      );
    },
    [showToast],
  );

  /** Pushes a task to a later time, with an Undo. */
  const snooze = useCallback(
    (task: Task, at: number) => {
      const before = { due: task.due, hasTime: task.hasTime, remindedFor: task.remindedFor };
      updateTask(task.id, { due: at, hasTime: true, remindedFor: undefined });
      showToast(
        <>
          Snoozed <span className="font-semibold">{task.title}</span>
          <span className="opacity-60"> · {dueLabel({ due: at, hasTime: true }, Date.now())}</span>
        </>,
        [{ label: "Undo", run: () => updateTask(task.id, before) }],
      );
    },
    [showToast],
  );

  const handleClearDone = useCallback(() => {
    const removed = tasks.filter((t) => t.done);
    if (removed.length === 0) return;
    clearDone();
    showToast(`Cleared ${removed.length} completed`, [
      { label: "Undo", run: () => removed.forEach(restoreTask) },
    ]);
  }, [tasks, showToast]);

  return { toggle: handleToggle, remove: handleRemove, snooze, clearCompleted: handleClearDone };
}
