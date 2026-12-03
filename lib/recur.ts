import type { Repeat } from "./types";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Adds months, clamping to the last day ("Jan 31 + 1 month" -> "Feb 28"). */
function addMonths(d: Date, n: number): Date {
  const x = new Date(d);
  const day = x.getDate();
  x.setDate(1);
  x.setMonth(x.getMonth() + n);
  const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  x.setDate(Math.min(day, last));
  return x;
}

function step(d: Date, repeat: Repeat): Date {
  const n = Math.max(1, Math.floor(repeat.interval));
  switch (repeat.freq) {
    case "daily":
      return addDays(d, n);
    case "weekly": {
      if (repeat.weekdays?.length) {
        const days = new Set(repeat.weekdays);
        let x = d;
        for (let i = 0; i < 7; i++) {
          x = addDays(x, 1);
          if (days.has(x.getDay())) return x;
        }
      }
      return addDays(d, 7 * n);
    }
    case "monthly":
      return addMonths(d, n);
    case "yearly":
      return addMonths(d, 12 * n);
  }
}

/** The first occurrence strictly after `after` (defaults to `due`). Keeps the time of day. */
export function nextOccurrence(due: number, repeat: Repeat, after: number = due): number {
  let current = new Date(due);
  for (let i = 0; i < 1000; i++) {
    current = step(current, repeat);
    if (current.getTime() > after) break;
  }
  return current.getTime();
}

/**
 * Moves a starting point onto the rule: "every Monday" starting on a Wednesday
 * lands on the next Monday, and a time that already passed today rolls forward.
 */
export function alignToRepeat(base: number, repeat: Repeat, hasTime: boolean, now: number): number {
  let d = new Date(base);
  if (repeat.freq === "weekly" && repeat.weekdays?.length) {
    const days = new Set(repeat.weekdays);
    for (let i = 0; i < 7 && !days.has(d.getDay()); i++) d = addDays(d, 1);
  }
  const floor = hasTime ? now : startOfDay(now);
  if (d.getTime() >= floor) return d.getTime();
  return nextOccurrence(d.getTime(), repeat, floor - 1);
}

export function describeRepeat(repeat: Repeat): string {
  const n = Math.max(1, repeat.interval);
  switch (repeat.freq) {
    case "daily":
      return n === 1 ? "Every day" : `Every ${n} days`;
    case "weekly": {
      const days = [...(repeat.weekdays ?? [])].sort((a, b) => a - b);
      if (days.length === 5 && days.join() === "1,2,3,4,5") return "Weekdays";
      if (days.length === 2 && days.join() === "0,6") return "Weekends";
      if (days.length === 1) return `Every ${DAY_NAMES[days[0]]}`;
      if (days.length > 1) return `Every ${days.map((d) => DAY_NAMES[d].slice(0, 3)).join(", ")}`;
      return n === 1 ? "Every week" : `Every ${n} weeks`;
    }
    case "monthly":
      return n === 1 ? "Every month" : `Every ${n} months`;
    case "yearly":
      return n === 1 ? "Every year" : `Every ${n} years`;
  }
}

/** Next date for "the 15th": this month if it is still ahead, otherwise next month. */
export function nextDayOfMonth(day: number, now: Date): Date {
  const make = (monthOffset: number) => {
    const first = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return new Date(first.getFullYear(), first.getMonth(), Math.min(day, last));
  };
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const thisMonth = make(0);
  return thisMonth.getTime() >= today.getTime() ? thisMonth : make(1);
}
