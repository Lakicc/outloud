import * as chrono from "chrono-node";
import { alignToRepeat, nextDayOfMonth } from "./recur";
import { resolveSelfCorrections } from "./selfcorrect";
import type { ParsedTask, Priority, Repeat } from "./types";

const LEAD =
  /^(?:(?:please|hey|hi|ok|okay|so|and|then|also|plus|after that|afterwards)[,\s]+)*(?:(?:can|could|would|will)\s+you(?:\s+please)?|(?:i|we)(?:'d| would) like (?:you )?to|i (?:want|need) you to|remind me (?:to|about|that|of)|(?:(?:i|we)(?:'ve| have)? )?(?:also )?(?:really )?(?:need|have|want|got|must|should|gotta) to|(?:i |we )?gotta|(?:i|we)(?:'ll|\s+will)(?:\s+need to|\s+have to)?|don'?t forget (?:to|that)|remember (?:to|that)|make sure (?:i|to|that i)|add (?:a )?(?:task )?(?:to|for)|create (?:a )?task (?:to|for)|new task:?|task:?|todo:?)\s+/i;

/** Strips stacked openers: "Can you remind me that I need to buy…" -> "buy…". */
function stripLeads(input: string): string {
  let out = input;
  for (let i = 0; i < 4; i++) {
    const next = out.replace(LEAD, "");
    if (next === out || !next.trim()) break;
    out = next;
  }
  return out;
}

/** "I have a meeting" -> "meeting", "there's a dentist appointment" -> "dentist appointment". */
const STATEMENT_LEAD =
  /^(?:i(?:'ve| have)(?: got)?|i got|we have|there(?:'s| is| are))\s+(?:(?:an?|the|some)\s+)?/i;

const HIGH = /\b(?:urgent(?:ly)?|asap|high[- ]priority|top priority|critical|important)\b/i;
const LOW = /\b(?:low[- ]priority|no rush|whenever|someday|when i have time)\b/i;
const STRIP_PRIORITY =
  /[,\s]*\b(?:urgent(?:ly)?|asap|critical|(?:high|top|low)[- ]priority|no rush|someday|whenever|when i have time)\b/gi;
const TAG = /(?:^|\s)(?:#|hashtag\s+)([a-z0-9][\w-]*)/gi;
const PREPOSITION_TAIL = /\b(?:on|at|by|before|for|due(?: on)?|until)\s*$/i;

/* ------------------------------------------------------------------ */
/* Recurrence: "every Monday", "daily", "every 2 weeks", "weekdays"    */
/* ------------------------------------------------------------------ */

const DAY =
  "(?:sun|mon|tue(?:s)?|wed(?:nes)?|thu(?:r|rs)?|fri|sat(?:ur)?)(?:day)?s?";
const DAY_PLURAL = "(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)days";
const DAY_INDEX: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const UNIT: Record<string, Repeat["freq"]> = {
  day: "daily",
  week: "weekly",
  month: "monthly",
  year: "yearly",
};

function dayIndex(word: string): number {
  return DAY_INDEX[word.slice(0, 3).toLowerCase()];
}

function namedDays(list: string): number[] {
  const found = list.match(new RegExp(DAY, "gi")) ?? [];
  return [...new Set(found.map(dayIndex))].sort((a, b) => a - b);
}

const REPEAT_RULES: { re: RegExp; build: (m: RegExpMatchArray) => Repeat }[] = [
  {
    re: /\bevery\s+(?:other|second)\s+(day|week|month|year)\b/i,
    build: (m) => ({ freq: UNIT[m[1].toLowerCase()], interval: 2 }),
  },
  {
    re: /\bevery\s+(\d+)\s+(day|week|month|year)s?\b/i,
    build: (m) => ({ freq: UNIT[m[2].toLowerCase()], interval: Math.max(1, Number(m[1])) }),
  },
  {
    re: /\b(?:every\s+weekdays?|on\s+weekdays|weekdays)\b/i,
    build: () => ({ freq: "weekly", interval: 1, weekdays: [1, 2, 3, 4, 5] }),
  },
  {
    re: /\b(?:every\s+weekends?|on\s+weekends)\b/i,
    build: () => ({ freq: "weekly", interval: 1, weekdays: [0, 6] }),
  },
  {
    re: new RegExp(`\\bevery\\s+(${DAY}(?:\\s*(?:,|and|&)\\s*(?:and\\s+)?${DAY})*)\\b`, "i"),
    build: (m) => ({ freq: "weekly", interval: 1, weekdays: namedDays(m[1]) }),
  },
  {
    // Only the plural repeats ("on Fridays"); "on Friday" is a single date.
    re: new RegExp(`\\bon\\s+(${DAY_PLURAL}(?:\\s*(?:,|and|&)\\s*(?:and\\s+)?${DAY_PLURAL})*)\\b`, "i"),
    build: (m) => ({ freq: "weekly", interval: 1, weekdays: namedDays(m[1]) }),
  },
  {
    re: /\b(?:every|each)\s+(day|week|month|year)\b/i,
    build: (m) => ({ freq: UNIT[m[1].toLowerCase()], interval: 1 }),
  },
  {
    re: /\b(daily|weekly|monthly|yearly|annually)\b/i,
    build: (m) => {
      const w = m[1].toLowerCase();
      const freq = w === "daily" ? "daily" : w === "weekly" ? "weekly" : w === "monthly" ? "monthly" : "yearly";
      return { freq, interval: 1 };
    },
  },
];

/** "on the 1st", "by the 15th". Left alone when a month follows ("the 3rd of March"). */
const ORDINAL_DAY =
  /\b(?:on\s+|by\s+|before\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)\b(?!\s+of\s+(?!(?:the\s+)?month\b))(?:\s+of\s+(?:the\s+)?month)?/i;

const MERIDIEM = /\d\s?[ap]\.?\s?m\b|\b(?:noon|midnight|morning|afternoon|evening|night|tonight)\b/i;

function tidy(text: string): string {
  return text
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/^[\s,.;:!-]+|[\s,.;:!?-]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\b(?:and|then|also)$/i, "")
    .replace(/^(?:and|then|also|plus)\s+/i, "")
    .replace(/^to\s+/i, "")
    .trim();
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ------------------------------------------------------------------ */
/* Descriptions: "buy a new fragrance, the fragrance is called Creed"  */
/* ------------------------------------------------------------------ */

const NOTE_FILLER = new Set([
  "it", "its", "it's", "is", "are", "was", "the", "a", "an", "that", "that's", "this", "they", "they're",
  "be", "for", "to", "so", "and", "very", "really", "just", "which", "of", "on", "at", "by",
]);

/** Marks where the title ends and the description begins while the rest of the parser runs. */
const NOTE_MARK = "¶";

const DESC_VERB = "(?:is|are|was|were|called|named|should|needs?|must|has|have|comes?|looks?|smells?|costs?|will)";

/** With punctuation: ", the fragrance is called X", "; it's for my brother", ". Note: …". */
const NOTE_PUNCT = new RegExp(
  `\\s*(?:[,;.:—–]|\\s-\\s)\\s*(?=(?:and\\s+)?(?:(?:the|this|that|it|its|they|these|those|my|his|her|their)\\b[^,.;]*?\\b${DESC_VERB}\\b|it(?:'s|s)\\b|which\\b|that(?:'s| is)\\b|(?:notes?|details?|description|desc|info)\\b\\s*:?|(?:make sure|preferably|ideally|especially|specifically|something like|by the way)\\b))`,
  "i",
);

/** "the car NAME is…", "the shoe SIZE is…": a spoken detail about the thing in the title. */
const ATTRIBUTE =
  "(?:name|brand|model|make|colou?r|size|type|flavou?r|number|address|price|budget|link|code|version|edition|title|author|artist|website|email|phone)";

/** Speech engines rarely add punctuation, so a few unmistakable phrases also start a description. */
const NOTE_SOFT = new RegExp(
  `\\s+(?:and\\s+)?(?=(?:(?:the|this|that|it)\\s+(?:[\\w'-]+\\s+){0,3}?(?:is|are)\\s+(?:called|named)\\b|(?:it|this|that)(?:'s| is)\\s+(?:called|named)\\b|which\\s+(?:is|are)\\s+(?:called|named)\\b|(?:the|this|that|its|my|his|her|their)\\s+(?:[\\w'-]+\\s+){0,3}?${ATTRIBUTE}\\s+(?:is|are)\\b|(?:it|they)\\s+(?:should|needs? to|has to|have to|must)\\s+be\\b|(?:the\\s+)?(?:notes?|details?|description)\\s+(?:is|are|says?)\\b|(?:make sure it|preferably|ideally|specifically)\\b))`,
  "i",
);

/* ------------------------------------------------------------------ */
/* Checklists: "buy groceries: milk, eggs and bread"                   */
/* ------------------------------------------------------------------ */

const CHECK_MARK = "‡";

/** A colon that is not part of a time ("5:30") and not a "note:" label. */
const LIST_COLON = /(?<![\d])\s*:\s*(?=[^\s\d]|\d{1,2}\s*(?:,|\band\b))/;

/** Spoken: "buy groceries including milk eggs and bread", "…the list is…", "…checklist…". */
const LIST_SOFT =
  /\s+(?:and\s+)?(?:including|the\s+(?:list|items|checklist|steps|ingredients)\s+(?:is|are|includes?)|(?:checklist|shopping list|list of items|items|steps|ingredients)\s*(?:is|are|:)?|(?:i\s+)?need\s+the\s+following)\b\s*/i;

const LABELS = /^(?:notes?|details?|description|desc|info|priority|due|date|time|tags?|when|where)$/i;

function markList(text: string): { head: string; marked: string | null } {
  const candidates: { index: number; length: number }[] = [];
  const colon = LIST_COLON.exec(text);
  if (colon && colon.index > 0) {
    const lastWord = text.slice(0, colon.index).trim().split(/\s+/).pop() ?? "";
    if (!LABELS.test(lastWord)) candidates.push({ index: colon.index, length: colon[0].length });
  }
  const soft = LIST_SOFT.exec(text);
  if (soft && soft.index > 0) candidates.push({ index: soft.index, length: soft[0].length });
  const first = candidates.sort((a, b) => a.index - b.index)[0];
  if (!first || text.slice(0, first.index).trim().length < 3) return { head: text, marked: null };
  return {
    head: text.slice(0, first.index),
    marked: ` ${CHECK_MARK} ${text.slice(first.index + first.length)}`,
  };
}

const ITEM_STOP = new Set(["and", "or", "plus", "also", "then", "the", "a", "an", "some", "of", "to"]);

/** Splits the spoken or typed list into clean items. Fewer than two items is not a checklist. */
function cleanChecklist(raw: string): string[] {
  const items = raw
    .split(/\s*(?:,|;|\n|\band\b|\bplus\b|\balso\b|\bthen\b)\s*/i)
    .map((i) => tidy(i).replace(/^(?:and|or|plus|also|then)\s+/i, ""))
    .filter((i) => i && !ITEM_STOP.has(i.toLowerCase()))
    .map(capitalize);
  return [...new Set(items)].slice(0, 30);
}

/** Inserts NOTE_MARK at the start of a description clause, if there is one. */
function markNote(text: string): string {
  const candidates = [NOTE_PUNCT.exec(text), NOTE_SOFT.exec(text)].filter(
    (m): m is RegExpExecArray => m !== null && m.index > 0 && text.slice(0, m.index).trim().length > 2,
  );
  if (candidates.length === 0) return text;
  const m = candidates.reduce((a, b) => (b.index < a.index ? b : a));
  return `${text.slice(0, m.index)} ${NOTE_MARK} ${text.slice(m.index + m[0].length)}`;
}

/** Tidies a description and drops it if there is nothing worth keeping. */
function cleanNote(raw: string): string | undefined {
  let note = tidy(raw)
    .replace(/^(?:notes?|details?|description|desc|info)\s*:?\s*/i, "")
    .replace(/^(?:and|that|which|so)\s+/i, "");
  note = tidy(note);
  // Leftovers like "it is" (after "urgent" was read as the priority) say nothing.
  const meaningful = note.split(/\s+/).filter((w) => w && !NOTE_FILLER.has(w.toLowerCase().replace(/[^a-z']/g, "")));
  if (meaningful.length === 0 || note.split(/\s+/).length < 2) return undefined;
  // Spoken names come out lowercase: "called creed aventus" -> "called Creed Aventus".
  // The same goes for "the car name is mercedes benz" or "the brand is nike".
  note = note.replace(
    new RegExp(`\\b(called|named|${ATTRIBUTE}\\s+(?:is|are))\\s+([^,.;]+)$`, "i"),
    (match, word: string, name: string) =>
      name.trim().split(/\s+/).length <= 4 && !/^(?:a|an|the|not|very|so)\s/i.test(name.trim()) && !/\d/.test(name)
        ? `${word} ${name.replace(/\b[a-z]/g, (c) => c.toUpperCase())}`
        : match,
  );
  return capitalize(note);
}

/** "at 6" is ambiguous; "at 6pm", "at 18:00" and "at 06:00" are not. */
function isAmbiguousTime(timeText: string): boolean {
  if (MERIDIEM.test(timeText)) return false;
  const digits = timeText.match(/(\d{1,2})(?::(\d{2}))?/);
  if (!digits) return false;
  if (digits[1].length === 2 && digits[1].startsWith("0")) return false;
  const hour = Number(digits[1]);
  return hour >= 1 && hour <= 11;
}

/** Swaps a time between morning and evening ("6:00 AM" <-> "6:00 PM"). */
export function flipMeridiem<T extends ParsedTask>(task: T): T {
  if (task.due == null || !task.hasTime) return task;
  const d = new Date(task.due);
  const h = d.getHours();
  d.setHours(h >= 12 ? h - 12 : h + 12);
  return { ...task, due: d.getTime() };
}

/**
 * Turns a spoken or typed sentence into a structured task.
 * Runs entirely on-device: no network, no model.
 */
export function parseTask(input: string, now?: Date): ParsedTask | null {
  const original = resolveSelfCorrections(input.replace(/\s+/g, " ").trim(), NEW_TASK_AFTER, STARTS_TASK);
  if (!original) return null;
  const reference = now ?? new Date();

  let text = original;

  const withoutLead = stripLeads(text);
  if (withoutLead.trim()) text = withoutLead;
  text = text.replace(/[,\s]+please[.!?]*$/i, "");

  // Split off a checklist and a description first; the date, priority and tags are still found across all of it.
  const list = markList(text);
  text = list.marked ? `${markNote(list.head)}${list.marked}` : markNote(text);

  // Tags: "#home" or "hashtag home"
  const tags: string[] = [];
  text = text.replace(TAG, (_match, tag: string) => {
    const t = tag.toLowerCase();
    if (!tags.includes(t)) tags.push(t);
    return " ";
  });

  // Priority
  let priority: Priority = "normal";
  if (HIGH.test(text)) priority = "high";
  else if (LOW.test(text)) priority = "low";
  text = text.replace(STRIP_PRIORITY, " ");

  // Recurrence
  let repeat: Repeat | null = null;
  for (const rule of REPEAT_RULES) {
    const m = text.match(rule.re);
    if (m && m.index !== undefined) {
      repeat = rule.build(m);
      text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
      break;
    }
  }

  // "the 15th" (chrono does not read a bare ordinal)
  let ordinalDay = null as number | null;
  text = text.replace(ORDINAL_DAY, (match, d: string) => {
    const n = Number(d);
    if (n < 1 || n > 31) return match;
    ordinalDay = n;
    return " ";
  });

  // Date and time. A bare "weekend" is usually part of the title ("plan the weekend trip").
  let date: Date | null = null;
  let hasTime = false;
  let explicitDay = false;
  let timeText = "";
  const hits = chrono
    .parse(text, reference, { forwardDate: true })
    .filter((r) => !/^weekends?$/i.test(r.text));
  const hit = hits[0];

  if (hit) {
    date = hit.start.date();
    hasTime = hit.start.isCertain("hour");
    explicitDay = hit.start.isCertain("day") || hit.start.isCertain("weekday");
    if (hasTime) timeText = hit.text;
    const spans = [{ index: hit.index, length: hit.text.length }];

    // "tomorrow ... at 6 am" arrives as two matches: a day, then a time of day.
    if (!hasTime) {
      const timeHit = hits
        .slice(1)
        .find((h) => h.start.isCertain("hour") && !h.start.isCertain("day") && !h.start.isCertain("weekday"));
      if (timeHit) {
        const t = timeHit.start.date();
        date.setHours(t.getHours(), t.getMinutes(), 0, 0);
        hasTime = true;
        timeText = timeHit.text;
        spans.push({ index: timeHit.index, length: timeHit.text.length });
      }
    }

    // Cut from the end so earlier indexes stay valid.
    spans.sort((a, b) => b.index - a.index);
    for (const span of spans) {
      const before = text.slice(0, span.index).replace(PREPOSITION_TAIL, "");
      text = `${before} ${text.slice(span.index + span.length)}`;
    }
  }

  // An ordinal day wins unless the sentence already names a day.
  if (ordinalDay !== null && !explicitDay) {
    const base = nextDayOfMonth(ordinalDay, reference);
    if (date && hasTime) base.setHours(date.getHours(), date.getMinutes(), 0, 0);
    date = base;
    explicitDay = true;
    if (!repeat && /\bmonth\b/i.test(original)) repeat = { freq: "monthly", interval: 1 };
  }

  let due: number | null = null;
  if (date) {
    if (!hasTime) date.setHours(0, 0, 0, 0);
    due = date.getTime();
  }

  // "every day at 9am" has no date of its own: start from the next matching moment.
  if (repeat && !explicitDay) {
    const base = date ?? new Date(reference);
    if (!date) base.setHours(0, 0, 0, 0);
    due = alignToRepeat(base.getTime(), repeat, hasTime, reference.getTime());
  }

  const [beforeList, ...listParts] = text.split(CHECK_MARK);
  const [mainText, ...noteParts] = beforeList.split(NOTE_MARK);
  const notes = cleanNote(noteParts.join(" "));
  const items = listParts.length ? cleanChecklist(listParts.join(" ")) : [];

  // "Tomorrow I need to buy…" only shows its lead once the date is gone, so strip again.
  let title = tidy(mainText);
  const withoutLeads = tidy(stripLeads(`${title} `));
  if (withoutLeads) title = withoutLeads;
  const withoutStatement = tidy(title.replace(STATEMENT_LEAD, ""));
  if (withoutStatement) title = withoutStatement;
  // A single item is just part of the title: "Pay: rent" stays "Pay: rent".
  if (items.length === 1) title = `${title}: ${items[0].charAt(0).toLowerCase()}${items[0].slice(1)}`;
  if (!title) title = tidy(original.replace(new RegExp(`[${NOTE_MARK}${CHECK_MARK}]`, "g"), " ")) || original;

  const task: ParsedTask = { title: capitalize(title), due, hasTime, priority, tags };
  if (notes) task.notes = notes;
  if (items.length >= 2) task.checklist = items;
  if (repeat) task.repeat = repeat;
  if (hasTime && isAmbiguousTime(timeText)) task.ambiguousTime = true;
  return task;
}

/* ------------------------------------------------------------------ */
/* Several tasks in one sentence                                       */
/* ------------------------------------------------------------------ */

const STARTERS = [
  "call", "buy", "send", "email", "text", "message", "book", "pay", "clean", "finish",
  "write", "read", "schedule", "pick up", "drop off", "meet", "visit", "order", "cancel",
  "renew", "prepare", "plan", "submit", "review", "fix", "update", "check", "ask", "get",
  "make", "take", "go", "water", "feed", "walk", "cook", "wash", "return", "bring", "print",
  "sign", "register", "study", "practice", "attend", "organize", "pack", "install", "reply",
  "follow up", "set up",
].join("|");

/** What a new task usually starts with: a task lead ("I need to") or a common action verb. */
const TASK_LEAD =
  `(?:(?:i|we)(?:'ve| have)?\\s+(?:also\\s+|really\\s+)?(?:need|have|want|got|must|should|gotta)\\b` +
  `|(?:i|we)(?:'ll| will|'m going to| am going to|'d like to| would like to|'d better| better)\\b` +
  `|i(?:'ve| have) got\\b|there(?:'s| is)\\b` +
  `|(?:need|have|got|want)\\s+to\\b|gotta\\b` +
  `|(?:remind me|don'?t forget|remember to|make sure)\\b` +
  `|(?:${STARTERS})\\b)`;

/** A time or day can come first: "and tonight I need to call mom". */
const LEADING_TIME =
  `(?:(?:today|tonight|tomorrow(?:\\s+(?:morning|afternoon|evening|night))?|this\\s+(?:morning|afternoon|evening|weekend)|next\\s+\\w+|on\\s+\\w+day|at\\s+\\d{1,2}(?::\\d{2})?\\s?(?:am|pm)?)\\s*,?\\s+)?`;

const NEXT_TASK = `${LEADING_TIME}${TASK_LEAD}`;

/** Words people drop in after "and": "and as well I need to", "and also", "plus another thing is". */
const FILLER =
  `(?:\\s*,?\\s+(?:as well|also|too|then|next|additionally|plus|and|oh|ok(?:ay)?|so|another thing(?: is)?|one more thing|and another thing)\\b)*`;

const CONNECTOR =
  `(?:\\b(?:and then|and also|and as well|and additionally|after that|afterwards|as well|additionally|plus|also|then|next)\\b|[,;]|\\.(?=\\s)|\\band\\b)`;

/** Splits only where a connector is followed by something that looks like a new task. */
const SPLIT = new RegExp(`\\s*${CONNECTOR}${FILLER}\\s+(?=${NEXT_TASK})`, "gi");
/** Same boundary without the `g` flag, for finding where a spoken correction ends. */
const NEW_TASK_AFTER = new RegExp(SPLIT.source, "i");
const STARTS_TASK = new RegExp(`^${NEXT_TASK}`, "i");

/**
 * Like `parseTask`, but splits one sentence into several tasks:
 * "I have a meeting tomorrow at 6 am and I need to buy groceries tonight at 4pm".
 * It is conservative: "buy milk and eggs" stays one task.
 */
export function parseTasks(input: string, now?: Date): ParsedTask[] {
  if (!input.trim()) return [];
  const reference = now ?? new Date();
  // "buy five eggs, no make it 6 eggs" is one task, not two: settle corrections before splitting.
  return resolveSelfCorrections(input, NEW_TASK_AFTER, STARTS_TASK)
    .split(SPLIT)
    .map((part) => part.trim())
    .filter((part) => part.length > 1)
    .map((part) => parseTask(part, reference))
    .filter((task): task is ParsedTask => task !== null);
}
