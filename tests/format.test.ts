import { describe, expect, it } from "vitest";
import { focusSummary } from "../lib/format";
import type { Task } from "../lib/types";

const at = (d: number, h = 0, min = 0) => new Date(2026, 11, d, h, min).getTime();
const NOW = at(3, 12);

let n = 0;
function task(patch: Partial<Task>): Task {
  n += 1;
  return { id: `t${n}`, title: `Task ${n}`, due: null, hasTime: false, priority: "normal", tags: [], done: false, createdAt: n, ...patch };
}

describe("focusSummary", () => {
  it("counts overdue and today, and picks the oldest overdue task as next", () => {
    const old = task({ due: at(1, 9), hasTime: true });
    const missed = task({ due: at(3, 8), hasTime: true }); // earlier today, time passed
    const later = task({ due: at(3, 18), hasTime: true });
    const tomorrow = task({ due: at(4, 9), hasTime: true });
    const inbox = task({});
    const f = focusSummary([later, tomorrow, inbox, missed, old], NOW);
    expect(f.overdue).toBe(2);
    expect(f.today).toBe(1);
    expect(f.next?.id).toBe(old.id);
  });

  it("falls back to the earliest task today", () => {
    const a = task({ due: at(3, 18), hasTime: true });
    const b = task({ due: at(3, 14), hasTime: true });
    expect(focusSummary([a, b], NOW).next?.id).toBe(b.id);
  });

  it("counts what is already done today toward progress", () => {
    const done = task({ due: at(3, 9), hasTime: true, done: true });
    const open = task({ due: at(3, 18), hasTime: true });
    const f = focusSummary([done, open], NOW);
    expect(f).toMatchObject({ overdue: 0, today: 1, doneToday: 1 });
  });

  it("has nothing next when nothing is due", () => {
    expect(focusSummary([task({ due: at(9) }), task({})], NOW).next).toBeNull();
  });
});
