import { describe, expect, it } from "vitest";
import { completeIn, createTasks, mergeIn, undoCompletionIn } from "../lib/task-ops";
import type { ParsedTask } from "../lib/types";

const parsed: ParsedTask = {
  title: "Buy groceries",
  due: new Date(2026, 5, 1, 9).getTime(),
  hasTime: true,
  priority: "normal",
  tags: [],
  checklist: ["milk", "eggs"],
  ambiguousTime: true,
};

describe("createTasks", () => {
  it("turns a checklist into subtasks and drops preview-only fields", () => {
    const [task] = createTasks([parsed], 5);
    expect(task.createdAt).toBe(5);
    expect(task.done).toBe(false);
    expect(task.subtasks?.map((s) => s.title)).toEqual(["milk", "eggs"]);
    expect(task).not.toHaveProperty("checklist");
    expect(task).not.toHaveProperty("ambiguousTime");
  });
});

describe("completeIn", () => {
  it("adds the next occurrence of a repeating task, and undo removes it", () => {
    const [task] = createTasks([{ ...parsed, repeat: { freq: "daily", interval: 1 } }]);
    const ticked = { ...task, subtasks: task.subtasks?.map((s) => ({ ...s, done: true })) };
    const result = completeIn([ticked], task.id, new Date(2026, 5, 1, 10).getTime())!;
    const { next } = result.completion;
    expect(result.tasks).toHaveLength(2);
    expect(next?.due).toBe(new Date(2026, 5, 2, 9).getTime());
    expect(next?.subtasks?.every((s) => !s.done)).toBe(true);

    const undone = undoCompletionIn(result.tasks, result.completion);
    expect(undone).toHaveLength(1);
    expect(undone[0].done).toBe(false);
  });

  it("returns null for a task that is gone", () => {
    expect(completeIn([], "missing")).toBeNull();
  });
});

describe("mergeIn", () => {
  it("skips tasks that are already in the list", () => {
    const [a, b] = createTasks([parsed, { ...parsed, title: "Other" }]);
    const result = mergeIn([a], [a, b]);
    expect(result.added).toBe(1);
    expect(result.tasks).toHaveLength(2);
  });
});
