import { describe, expect, it } from "vitest";
import { alignToRepeat, describeRepeat, nextDayOfMonth, nextOccurrence } from "../lib/recur";
import type { Repeat } from "../lib/types";

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();

describe("nextOccurrence", () => {
  it("adds days and keeps the time of day", () => {
    expect(nextOccurrence(at(2026, 12, 3, 9, 30), { freq: "daily", interval: 1 })).toBe(at(2026, 12, 4, 9, 30));
    expect(nextOccurrence(at(2026, 12, 3, 9), { freq: "daily", interval: 3 })).toBe(at(2026, 12, 6, 9));
  });

  it("finds the next listed weekday", () => {
    const rule: Repeat = { freq: "weekly", interval: 1, weekdays: [1, 4] };
    // Thursday -> next Monday
    expect(nextOccurrence(at(2026, 12, 3, 9), rule)).toBe(at(2026, 12, 7, 9));
    // Monday -> that Thursday
    expect(nextOccurrence(at(2026, 12, 7, 9), rule)).toBe(at(2026, 12, 10, 9));
  });

  it("skips occurrences that are already in the past", () => {
    const rule = { freq: "daily", interval: 1 } as const;
    expect(nextOccurrence(at(2026, 12, 1, 9), rule, at(2026, 12, 3, 12))).toBe(at(2026, 12, 4, 9));
  });

  it("clamps month ends", () => {
    expect(nextOccurrence(at(2027, 1, 31), { freq: "monthly", interval: 1 })).toBe(at(2027, 2, 28));
  });

  it("handles years", () => {
    expect(nextOccurrence(at(2026, 12, 3), { freq: "yearly", interval: 1 })).toBe(at(2027, 12, 3));
  });
});

describe("alignToRepeat", () => {
  it("moves to the first matching weekday", () => {
    const rule: Repeat = { freq: "weekly", interval: 1, weekdays: [1] };
    expect(alignToRepeat(at(2026, 12, 3, 9), rule, true, at(2026, 12, 3, 10))).toBe(at(2026, 12, 7, 9));
  });

  it("rolls a passed time to the next occurrence", () => {
    const rule = { freq: "daily", interval: 1 } as const;
    expect(alignToRepeat(at(2026, 12, 3, 8), rule, true, at(2026, 12, 3, 10))).toBe(at(2026, 12, 4, 8));
  });

  it("keeps today for date-only rules", () => {
    const rule = { freq: "daily", interval: 1 } as const;
    expect(alignToRepeat(at(2026, 12, 3), rule, false, at(2026, 12, 3, 10))).toBe(at(2026, 12, 3));
  });
});

describe("describeRepeat", () => {
  it("writes readable labels", () => {
    expect(describeRepeat({ freq: "daily", interval: 1 })).toBe("Every day");
    expect(describeRepeat({ freq: "weekly", interval: 2 })).toBe("Every 2 weeks");
    expect(describeRepeat({ freq: "weekly", interval: 1, weekdays: [1, 2, 3, 4, 5] })).toBe("Weekdays");
    expect(describeRepeat({ freq: "weekly", interval: 1, weekdays: [1] })).toBe("Every Monday");
    expect(describeRepeat({ freq: "weekly", interval: 1, weekdays: [2, 4] })).toBe("Every Tue, Thu");
    expect(describeRepeat({ freq: "monthly", interval: 1 })).toBe("Every month");
  });
});

describe("nextDayOfMonth", () => {
  it("uses this month while the day is ahead, otherwise next month", () => {
    const now = new Date(2026, 11, 3, 10);
    expect(nextDayOfMonth(20, now).getTime()).toBe(at(2026, 12, 20));
    expect(nextDayOfMonth(1, now).getTime()).toBe(at(2027, 1, 1));
    expect(nextDayOfMonth(3, now).getTime()).toBe(at(2026, 12, 3));
  });

  it("clamps short months", () => {
    expect(nextDayOfMonth(31, new Date(2027, 1, 10)).getTime()).toBe(at(2027, 2, 28));
  });
});
