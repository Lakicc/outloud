import { describe, expect, it } from "vitest";
import { buildReminders } from "../lib/push-client";
import type { Task } from "../lib/types";

const at = (d: number, h = 0, min = 0) => new Date(2026, 11, d, h, min).getTime();
const NOW = at(3, 12);

const base: Task = { id: "t", title: "Task", due: null, hasTime: false, priority: "normal", tags: [], done: false, createdAt: 0 };

describe("buildReminders", () => {
  it("lists open tasks with a reminder time, earliest first", () => {
    const list = buildReminders(
      [
        { ...base, id: "b", title: "Later", due: at(4, 17), hasTime: true },
        { ...base, id: "a", title: "Sooner", due: at(3, 15), hasTime: true },
        { ...base, id: "c", title: "Date only", due: at(5) },
      ],
      NOW,
    );
    expect(list.map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(list[0]).toMatchObject({ title: "Sooner", at: at(3, 15), body: "Today · 3:00 PM" });
    expect(list[2].at).toBe(at(5, 9)); // all-day tasks remind at 9:00
  });

  it("skips done, undated and long-gone tasks", () => {
    const list = buildReminders(
      [
        { ...base, id: "done", due: at(4, 9), hasTime: true, done: true },
        { ...base, id: "none" },
        { ...base, id: "gone", due: at(2, 9), hasTime: true },
        { ...base, id: "justnow", due: at(3, 11, 50), hasTime: true },
      ],
      NOW,
    );
    expect(list.map((r) => r.id)).toEqual(["justnow"]);
  });
});
