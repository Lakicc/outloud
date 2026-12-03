import { describe, expect, it } from "vitest";
import { correctionTarget, parseCorrection } from "../lib/correct";
import type { Task } from "../lib/types";

// Thursday 3 Dec 2026, 10:00
const NOW = new Date(2026, 11, 3, 10, 0).getTime();

function task(patch: Partial<Task> = {}): Task {
  return {
    id: "t1",
    title: "Call the dentist",
    due: new Date(2026, 11, 4, 18, 0).getTime(), // tomorrow 6 pm
    hasTime: true,
    priority: "normal",
    tags: [],
    done: false,
    createdAt: NOW - 10_000,
    ...patch,
  };
}

function update(text: string, t: Task = task()) {
  const c = parseCorrection(text, t, NOW);
  return c?.kind === "update" ? c.patch : null;
}

describe("parseCorrection: time", () => {
  it('"no, make it 6" keeps the day and the part of the day', () => {
    const p = update("no, make it 6", task({ due: new Date(2026, 11, 4, 17, 0).getTime() }));
    expect(new Date(p!.due!).getHours()).toBe(18);
    expect(new Date(p!.due!).getDate()).toBe(4);
    expect(p!.hasTime).toBe(true);
  });

  it("keeps morning for a morning task", () => {
    const p = update("no make it 7", task({ due: new Date(2026, 11, 4, 6, 0).getTime() }));
    expect(new Date(p!.due!).getHours()).toBe(7);
  });

  it("takes an explicit am or pm", () => {
    expect(new Date(update("actually make it 9 am")!.due!).getHours()).toBe(9);
    expect(new Date(update("no, 8:30 pm")!.due!).getHours()).toBe(20);
    expect(new Date(update("no, 8:30 pm")!.due!).getMinutes()).toBe(30);
  });

  it('"at 7 pm" moves only the time', () => {
    const p = update("no, at 7 pm")!;
    expect(new Date(p.due!).getDate()).toBe(4);
    expect(new Date(p.due!).getHours()).toBe(19);
  });

  it("gives a task without a time one", () => {
    const p = update("no, make it 5", task({ due: null, hasTime: false }))!;
    expect(p.hasTime).toBe(true);
    expect(new Date(p.due!).getHours()).toBe(17);
    expect(p.due!).toBeGreaterThan(NOW);
  });
});

describe("parseCorrection: day", () => {
  it("moves to another day and keeps the time", () => {
    const p = update("actually make it Monday")!;
    const d = new Date(p.due!);
    expect(d.getDay()).toBe(1);
    expect(d.getHours()).toBe(18);
    expect(p.hasTime).toBe(true);
  });

  it("takes a day and a time together", () => {
    const d = new Date(update("no, make it tomorrow at 9 am", task({ due: NOW }))!.due!);
    expect(d.getDate()).toBe(4);
    expect(d.getHours()).toBe(9);
  });
});

describe("parseCorrection: shifting, priority, renaming", () => {
  it("pushes by an amount", () => {
    expect(update("push it back an hour")!.due).toBe(new Date(2026, 11, 4, 19, 0).getTime());
    expect(update("move it forward 30 minutes")!.due).toBe(new Date(2026, 11, 4, 18, 30).getTime());
    expect(update("no, a day later")!.due).toBe(new Date(2026, 11, 5, 18, 0).getTime());
  });

  it("changes priority", () => {
    expect(update("make it high priority")).toEqual({ priority: "high" });
    expect(update("actually it's low priority")).toBeNull(); // no pointer verb: left to the normal parser
    expect(update("no, make it low priority")).toEqual({ priority: "low" });
    expect(update("make it normal priority", task({ priority: "high" }))).toEqual({ priority: "normal" });
  });

  it("renames", () => {
    expect(update("no, rename it to Call Dr. Smith")).toEqual({ title: "Call Dr. Smith" });
    expect(update("call it buy oat milk")).toEqual({ title: "Buy oat milk" });
  });
});

describe("parseCorrection: removing", () => {
  it.each(["no, cancel that", "delete that", "never mind", "scratch that", "forget it", "actually, remove the last one"])(
    "%s",
    (text) => {
      expect(parseCorrection(text, task(), NOW)).toEqual({ kind: "remove" });
    },
  );
});

describe("parseCorrection: not a correction", () => {
  it.each([
    "buy milk tomorrow",
    "make a cake for the party",
    "make it rain at 5 pm", // starts with a pointer, but has a task in it
    "no, buy bread tomorrow at 5", // a new task that starts with "no"
    "actually I need to call mom",
    "cancel the subscription",
    "no",
  ])("%s", (text) => {
    expect(parseCorrection(text, task(), NOW)).toBeNull();
  });
});

describe("correctionTarget", () => {
  it("picks the newest open task from the last couple of minutes", () => {
    const a = task({ id: "a", createdAt: NOW - 50_000 });
    const b = task({ id: "b", createdAt: NOW - 5_000 });
    expect(correctionTarget([a, b], NOW)?.id).toBe("b");
  });

  it("picks the last spoken task when one sentence added several", () => {
    const first = task({ id: "first", createdAt: NOW - 5_000 });
    const second = task({ id: "second", createdAt: NOW - 5_000 });
    const older = task({ id: "older", createdAt: NOW - 50_000 });
    expect(correctionTarget([first, second, older], NOW)?.id).toBe("second");
  });

  it("ignores old and finished tasks", () => {
    expect(correctionTarget([task({ createdAt: NOW - 10 * 60_000 })], NOW)).toBeNull();
    expect(correctionTarget([task({ done: true })], NOW)).toBeNull();
    expect(correctionTarget([], NOW)).toBeNull();
  });
});

describe("parseCorrection: quantities", () => {
  const eggs = () => task({ title: "Buy 5 eggs", due: null, hasTime: false });

  it("changes a quantity in the title", () => {
    expect(update("no, make it 6 eggs", eggs())).toEqual({ title: "Buy 6 eggs" });
    expect(update("no make it 6", eggs())).toEqual({ title: "Buy 6 eggs" });
    expect(update("actually make it twelve eggs", eggs())).toEqual({ title: "Buy twelve eggs" });
  });

  it("still reads a bare number as a time when the task has one", () => {
    const p = update("no, make it 6", task({ title: "Buy 5 eggs" }));
    expect(p?.title).toBeUndefined();
    expect(new Date(p!.due!).getHours()).toBe(18);
  });
});
