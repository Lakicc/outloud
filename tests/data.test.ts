import { describe, expect, it } from "vitest";
import { backupFileName, createBackup, parseBackup, sanitizeTask } from "../lib/data";
import type { Task } from "../lib/types";

const task: Task = {
  id: "a",
  title: "Call the dentist",
  due: new Date(2026, 11, 4, 15).getTime(),
  hasTime: true,
  priority: "high",
  tags: ["health"],
  done: false,
  createdAt: 1,
  repeat: { freq: "weekly", interval: 1, weekdays: [1] },
  notes: "Ask about the new patient form",
  subtasks: [
    { id: "s1", title: "Insurance card", done: true },
    { id: "s2", title: "Forms", done: false },
  ],
};

describe("backup round trip", () => {
  it("restores what was exported", () => {
    const result = parseBackup(JSON.stringify(createBackup([task])));
    expect(result).toEqual({ ok: true, tasks: [task], skipped: 0 });
  });

  it("accepts a bare array of tasks", () => {
    const result = parseBackup(JSON.stringify([task]));
    expect(result.ok && result.tasks).toEqual([task]);
  });
});

describe("parseBackup", () => {
  it("rejects text that is not JSON", () => {
    expect(parseBackup("not json")).toEqual({ ok: false, error: "That file isn't valid JSON." });
  });

  it("rejects JSON without tasks", () => {
    expect(parseBackup('{"hello":1}').ok).toBe(false);
  });

  it("skips entries that are not tasks and counts them", () => {
    const result = parseBackup(JSON.stringify({ tasks: [task, { id: "", title: "x" }, 5, null] }));
    expect(result).toMatchObject({ ok: true, skipped: 3 });
    expect(result.ok && result.tasks).toHaveLength(1);
  });
});

describe("sanitizeTask", () => {
  it("fills in safe defaults", () => {
    const clean = sanitizeTask({ id: "x", title: "  Pay rent  ", priority: "urgent!!", tags: [1, "home"], hasTime: true });
    expect(clean).toMatchObject({
      id: "x",
      title: "Pay rent",
      due: null,
      hasTime: false, // no due date, so no time
      priority: "normal",
      tags: ["home"],
      done: false,
    });
  });

  it("keeps valid checklist items and drops broken ones", () => {
    const clean = sanitizeTask({
      id: "x",
      title: "t",
      subtasks: [{ id: "a", title: " Milk ", done: true }, { title: "" }, 4, { title: "Eggs" }],
    });
    expect(clean?.subtasks).toHaveLength(2);
    expect(clean?.subtasks?.[0]).toEqual({ id: "a", title: "Milk", done: true });
    expect(clean?.subtasks?.[1]).toMatchObject({ title: "Eggs", done: false });
  });

  it("drops invalid repeat rules", () => {
    expect(sanitizeTask({ id: "x", title: "t", repeat: { freq: "hourly", interval: 1 } })?.repeat).toBeUndefined();
    expect(sanitizeTask({ id: "x", title: "t", repeat: { freq: "daily", interval: -3 } })?.repeat).toEqual({
      freq: "daily",
      interval: 1,
    });
  });
});

describe("backupFileName", () => {
  it("uses the local date", () => {
    expect(backupFileName(new Date(2026, 11, 3))).toBe("outloud-backup-2026-12-03.json");
  });
});
