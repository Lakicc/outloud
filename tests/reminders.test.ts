import { describe, expect, it } from "vitest";
import { dueReminders, reminderTime, snoozeOptions } from "../lib/reminders";
import type { Task } from "../lib/types";

const at = (d: number, h = 0, min = 0) => new Date(2026, 11, d, h, min).getTime();

const base: Task = {
  id: "t",
  title: "Task",
  due: null,
  hasTime: false,
  priority: "normal",
  tags: [],
  done: false,
  createdAt: 0,
};

describe("reminderTime", () => {
  it("uses the due time when there is one", () => {
    expect(reminderTime({ ...base, due: at(4, 15), hasTime: true })).toBe(at(4, 15));
  });

  it("reminds at 9:00 for date-only tasks", () => {
    expect(reminderTime({ ...base, due: at(4) })).toBe(at(4, 9));
  });

  it("never reminds for done or undated tasks", () => {
    expect(reminderTime({ ...base, due: at(4, 15), hasTime: true, done: true })).toBeNull();
    expect(reminderTime(base)).toBeNull();
  });
});

describe("snoozeOptions", () => {
  it("offers an hour, tonight and tomorrow during the day", () => {
    const options = snoozeOptions(at(3, 10, 30));
    expect(options.map((o) => o.kind)).toEqual(["hour", "tonight", "tomorrow"]);
    expect(options[0].at).toBe(at(3, 11, 30));
    expect(options[1].at).toBe(at(3, 20));
    expect(options[2].at).toBe(at(4, 9));
  });

  it("drops tonight when it is almost tonight already", () => {
    expect(snoozeOptions(at(3, 18, 30)).map((o) => o.kind)).toEqual(["hour", "tomorrow"]);
    expect(snoozeOptions(at(3, 23)).map((o) => o.kind)).toEqual(["hour", "tomorrow"]);
  });

  it("rolls tomorrow over the end of the month", () => {
    expect(snoozeOptions(at(31, 12)).find((o) => o.kind === "tomorrow")?.at).toBe(new Date(2027, 0, 1, 9).getTime());
  });
});

describe("dueReminders", () => {
  const task: Task = { ...base, due: at(4, 15), hasTime: true };

  it("fires once the time has come", () => {
    expect(dueReminders([task], at(4, 14, 59))).toEqual([]);
    expect(dueReminders([task], at(4, 15, 1))).toEqual([task]);
  });

  it("does not fire twice for the same due time", () => {
    expect(dueReminders([{ ...task, remindedFor: task.due! }], at(4, 16))).toEqual([]);
  });

  it("fires again after the due time changes", () => {
    expect(dueReminders([{ ...task, remindedFor: at(4, 9) }], at(4, 16))).toEqual([{ ...task, remindedFor: at(4, 9) }]);
  });

  it("ignores things that came due long ago", () => {
    expect(dueReminders([task], at(6, 15))).toEqual([]);
  });
});
