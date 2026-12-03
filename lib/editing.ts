import { describeRepeat } from "./recur";
import type { Priority, Repeat } from "./types";

/** Choices the task editor offers, shared by the web and phone apps. */

export type RepeatKey = "none" | "daily" | "weekdays" | "weekly" | "biweekly" | "monthly" | "yearly" | "custom";

const REPEAT_OPTIONS: { value: RepeatKey; label: string }[] = [
  { value: "none", label: "Never" },
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekly", label: "Every week" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Every month" },
  { value: "yearly", label: "Every year" },
];

export const PRIORITIES: { value: Priority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
];

export function repeatToKey(repeat: Repeat | null | undefined): RepeatKey {
  if (!repeat) return "none";
  const days = repeat.weekdays ?? [];
  if (repeat.freq === "daily" && repeat.interval === 1) return "daily";
  if (repeat.freq === "weekly" && days.join() === "1,2,3,4,5") return "weekdays";
  if (repeat.freq === "weekly" && days.length === 1 && repeat.interval === 1) return "weekly";
  if (repeat.freq === "weekly" && days.length === 0 && repeat.interval === 2) return "biweekly";
  if (repeat.freq === "weekly" && days.length === 0 && repeat.interval === 1) return "weekly";
  if (repeat.freq === "monthly" && repeat.interval === 1) return "monthly";
  if (repeat.freq === "yearly" && repeat.interval === 1) return "yearly";
  return "custom";
}

export function keyToRepeat(key: RepeatKey, date: Date, existing: Repeat | null | undefined): Repeat | null {
  switch (key) {
    case "none":
      return null;
    case "daily":
      return { freq: "daily", interval: 1 };
    case "weekdays":
      return { freq: "weekly", interval: 1, weekdays: [1, 2, 3, 4, 5] };
    case "weekly":
      return { freq: "weekly", interval: 1, weekdays: [date.getDay()] };
    case "biweekly":
      return { freq: "weekly", interval: 2 };
    case "monthly":
      return { freq: "monthly", interval: 1 };
    case "yearly":
      return { freq: "yearly", interval: 1 };
    case "custom":
      return existing ?? null;
  }
}

/** The repeat choices for one task: a rule that fits none of the presets is listed too. */
export function repeatOptions(existing: Repeat | null | undefined): { value: RepeatKey; label: string }[] {
  if (!existing || repeatToKey(existing) !== "custom") return REPEAT_OPTIONS;
  return [...REPEAT_OPTIONS, { value: "custom", label: describeRepeat(existing) }];
}

export function parseTags(text: string): string[] {
  const tags = text
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#/, "").toLowerCase())
    .filter(Boolean);
  return [...new Set(tags)].slice(0, 20);
}
