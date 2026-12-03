import { parseTask } from "./parse";
import { replaceQuantity } from "./selfcorrect";
import type { Priority, Task } from "./types";

/**
 * Spoken corrections: "no, make it 6", "actually tomorrow", "push it back an hour",
 * "no, cancel that". They change the task you just added instead of creating a new one.
 * Runs on-device, like the rest of the parser.
 */

export type Correction =
  | { kind: "remove" }
  | { kind: "update"; patch: Partial<Pick<Task, "title" | "due" | "hasTime" | "priority">> };

/** A correction only makes sense right after adding a task. */
export const CORRECTION_WINDOW_MS = 2 * 60_000;

/**
 * The task a correction applies to: the newest open one, if it was added a moment ago.
 * Tasks added by one sentence share a timestamp and sit in spoken order, so the last of them wins.
 */
export function correctionTarget(tasks: Task[], now: number): Task | null {
  let latest: Task | null = null;
  for (const t of tasks) {
    if (t.done) continue;
    if (!latest || t.createdAt >= latest.createdAt) latest = t;
  }
  return latest && now - latest.createdAt <= CORRECTION_WINDOW_MS ? latest : null;
}

/** Words people open a correction with: "no,", "actually", "wait", "I meant". */
const MARKER = /^(?:(?:no|nope|nah|actually|wait|sorry|oops|hold on|i mean|i meant|correction)\b[,.!:\s]*)+/i;
/** "make it", "change that to", "move it": a verb that points back at the last task. */
const POINTER =
  /^(?:make|change|set|move|push|switch|update|reschedule|bump|delay|postpone|rename|call)\s+(?:it|that|this|the (?:last|previous) (?:one|task))\b[,\s]*/i;

const REMOVE =
  /^(?:(?:no|nope|actually|wait|oops)\b[,.!\s]*)?(?:(?:cancel|delete|remove|forget|scrap|undo|ignore)\s+(?:that|it|the last (?:one|task))|never\s?mind|scratch that)\b/i;

const NORMAL_PRIORITY = /\b(?:(?:normal|regular|medium)\s+priority|not\s+(?:urgent|important))\b/i;

const DATE_WORDS =
  /\b(?:today|tonight|tomorrow|tmrw|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next|this\s+(?:week|month|weekend|morning|afternoon|evening)|in\s+(?:an?|\d+)|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}(?:st|nd|rd|th)|on\s)/i;

const AMOUNT: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, "half a": 0.5, "half an": 0.5 };
const UNIT_MS: Record<string, number> = {
  minute: 60_000,
  min: 60_000,
  hour: 3_600_000,
  day: 86_400_000,
  week: 7 * 86_400_000,
};

const SHIFT_AFTER_VERB =
  /^(?:push|move|delay|postpone|bump)\s+(?:it|that)\s+(?:back\s+|forward\s+|out\s+)?(?:by\s+)?(half an?|an?|one|two|three|four|five|\d+)\s*(minute|min|hour|day|week)s?\b/i;
const SHIFT_PLAIN = /^(half an?|an?|one|two|three|four|five|\d+)\s*(minute|min|hour|day|week)s?\s+(later|earlier|sooner)\b/i;

const BARE_TIME = /^(?:to\s+|for\s+|at\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/i;

/** Sets the clock time on a task's day, keeping the day. */
function atTime(task: Task, hours: number, minutes: number, now: number): number {
  const base = new Date(task.due ?? now);
  base.setHours(hours, minutes, 0, 0);
  // A task with no date yet: pick the next time that clock reading happens.
  if (task.due == null && base.getTime() < now) base.setDate(base.getDate() + 1);
  return base.getTime();
}

function bareTime(match: RegExpMatchArray, task: Task, now: number): Correction | null {
  let hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const mer = match[3]?.toLowerCase().replace(/\./g, "");
  if (minutes > 59 || hours > 24 || (hours === 0 && !match[2])) return null;
  if (mer) {
    if (hours < 1 || hours > 12) return null;
    hours = mer === "pm" ? (hours === 12 ? 12 : hours + 12) : hours === 12 ? 0 : hours;
  } else if (hours >= 1 && hours <= 11) {
    // "make it 6" keeps the part of the day the task already had. With no time yet, 1-6 reads as evening.
    const wasPm = task.due != null && task.hasTime ? new Date(task.due).getHours() >= 12 : hours <= 6;
    if (wasPm) hours += 12;
  }
  if (hours === 24) hours = 0;
  return { kind: "update", patch: { due: atTime(task, hours, minutes, now), hasTime: true } };
}

function shift(task: Task, amount: string, unit: string, direction: 1 | -1, now: number): Correction | null {
  const key = amount.toLowerCase();
  const n = Number.isNaN(Number(key)) ? AMOUNT[key] : Number(key);
  const ms = UNIT_MS[unit.toLowerCase()];
  if (!n || !ms) return null;
  const isClockUnit = ms < 86_400_000;
  const base = task.due ?? now;
  const due = base + direction * n * ms;
  // Moving by minutes or hours means the task now has a time of day.
  return { kind: "update", patch: { due, hasTime: isClockUnit ? true : task.hasTime } };
}

function capitalizeFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Reads `text` as a correction to `task`, or returns null when it is just a new task.
 * Needs a clear sign it refers back to the last task ("no", "actually", "make it", …)
 * and something concrete to change.
 */
export function parseCorrection(text: string, task: Task, now: number = Date.now()): Correction | null {
  let body = text.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  if (!body) return null;

  if (REMOVE.test(body)) return { kind: "remove" };

  const marked = MARKER.test(body);
  body = body.replace(MARKER, "").trim();
  if (!marked && !POINTER.test(body)) return null;
  if (!body) return null;

  // "rename it to buy oat milk"
  const rename = body.match(/^(?:rename|call)\s+(?:it|that|this)\s+(?:to\s+)?(.+)$/i);
  if (rename) {
    const title = capitalizeFirst(rename[1].trim());
    return title ? { kind: "update", patch: { title } } : null;
  }

  // "push it back an hour", "an hour later"
  const shiftAfter = body.match(SHIFT_AFTER_VERB);
  if (shiftAfter) return shift(task, shiftAfter[1], shiftAfter[2], 1, now);
  const plainShift = body.match(SHIFT_PLAIN);
  if (plainShift) return shift(task, plainShift[1], plainShift[2], plainShift[3].toLowerCase() === "later" ? 1 : -1, now);

  // "make it" / "change it to" are gone; what is left says what to change.
  const rest = body.replace(POINTER, "").replace(/^(?:to|for)\s+/i, "").trim();
  if (!rest || rest.split(/\s+/).length > 9) return null;

  // "make it 6 eggs", or just "make it 6" on a task that has no time: a quantity in the title.
  const looksLikeTime = /\d\s*(?:a\.?m\.?|p\.?m\.?)|\d:\d\d|o'?clock/i.test(rest);
  const bare = rest.match(BARE_TIME);
  if (!looksLikeTime && (!bare || !task.hasTime)) {
    const title = replaceQuantity(task.title, rest);
    if (title && title !== task.title) return { kind: "update", patch: { title: title.charAt(0).toUpperCase() + title.slice(1) } };
  }
  if (bare) return bareTime(bare, task, now);

  const patch: Extract<Correction, { kind: "update" }>["patch"] = {};

  if (NORMAL_PRIORITY.test(rest)) {
    patch.priority = "normal" satisfies Priority;
  }

  const parsed = parseTask(NORMAL_PRIORITY.test(rest) ? rest.replace(NORMAL_PRIORITY, "") : rest, new Date(now));
  // Words left over once the date and priority are gone mean a new task ("actually, buy milk tomorrow").
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const onlyDetails = !parsed || plain(parsed.title) === plain(NORMAL_PRIORITY.test(rest) ? rest.replace(NORMAL_PRIORITY, "") : rest);
  if (parsed && onlyDetails) {
    if (parsed.priority !== "normal" && !patch.priority) patch.priority = parsed.priority;
    if (parsed.due != null) {
      const explicitDay = DATE_WORDS.test(rest);
      if (explicitDay) {
        let due = parsed.due;
        // "make it friday" keeps the time the task already had.
        if (!parsed.hasTime && task.hasTime && task.due != null) {
          const old = new Date(task.due);
          const d = new Date(due);
          d.setHours(old.getHours(), old.getMinutes(), 0, 0);
          due = d.getTime();
        }
        patch.due = due;
        patch.hasTime = parsed.hasTime || task.hasTime;
      } else if (parsed.hasTime) {
        // "at 7 pm" only moves the time, not the day.
        const clock = new Date(parsed.due);
        patch.due = atTime(task, clock.getHours(), clock.getMinutes(), now);
        patch.hasTime = true;
      }
    }
  }

  return Object.keys(patch).length > 0 ? { kind: "update", patch } : null;
}
