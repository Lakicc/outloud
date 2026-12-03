import * as chrono from "chrono-node";

/**
 * Corrections spoken inside one sentence:
 *   "buy five eggs, no make it 6 eggs"   -> "buy 6 eggs"
 *   "meeting at 5 pm no make it 6"        -> "meeting at 6 pm"
 *   "call mom tomorrow, actually Friday"  -> "call mom Friday"
 * Speech recognition rarely adds punctuation, so a bare "no" only counts when a
 * pointer like "make it" follows it.
 */

const NUMBER_WORDS =
  "zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|dozen|half a dozen";
const NUMBER = `(?:\\d+(?:\\.\\d+)?|${NUMBER_WORDS})`;
const NUMBER_TOKEN = new RegExp(`\\b${NUMBER}\\b`, "gi");
const LEADING_QUANTITY = new RegExp(`^(${NUMBER})\\b\\s*(.*)$`, "i");
const BARE_TIME = /^(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/i;
const PRIORITY_ONLY = /^(?:(?:high|low|top|normal)\s+priority|urgent|urgently|important|asap|not urgent)$/i;

const POINTER =
  "(?:(?:let's|let us)\\s+)?(?:make|change|set)\\s+(?:it|that|this)(?:\\s+(?:to|into|for))?|it\\s+should\\s+(?:be|say)|should\\s+be|i\\s+(?:meant|mean)|it'?s|it\\s+is|rather|instead";

/** Where a correction starts: a separator, a marker word and, usually, a pointer. */
const MARKER = new RegExp(
  `(?<sep>[.,;:!?—-]+\\s*|\\s+)` +
    `(?:(?<hard>wait|sorry|oops|scratch that|correction)\\b[,.!?]*\\s*(?:no\\b[,.!?]*\\s*)?` +
    `|(?<soft>no|nope|nah|actually)\\b[,.!?]*\\s*(?:(?:wait|sorry|actually)\\b[,.!?]*\\s*)?)` +
    `(?:(?<pointer>${POINTER})\\s*)?`,
  "i",
);

/** "no problem", "no one", "no more" are not corrections. */
const NOT_A_CORRECTION = /^(?:problem|one|more|way|need|worries|longer|matter|rush|time|idea|doubt|hurry|pressure|big deal|sugar|salt)\b/i;


/** Swaps the last quantity in `text` ("five eggs") for the one in `quantity` ("6 eggs"). */
export function replaceQuantity(text: string, quantity: string): string | null {
  const lead = quantity.trim().match(LEADING_QUANTITY);
  if (!lead) return null;
  const [, number, rest] = lead;

  const taken = chrono.parse(text).map((h) => ({ start: h.index, end: h.index + h.text.length }));
  let target: { index: number; text: string } | null = null;
  for (const m of text.matchAll(NUMBER_TOKEN)) {
    const at = m.index ?? 0;
    // Skip numbers that are part of a date or time ("5 pm", "on the 3rd").
    if (taken.some((s) => at >= s.start && at < s.end)) continue;
    target = { index: at, text: m[0] };
  }
  if (!target) return null;

  const after = text.slice(target.index + target.text.length);
  let kept = after;
  if (rest) {
    // The corrected quantity brings its own noun: replace as many words after the number as it has.
    const nextDate = chrono.parse(after)[0];
    const reach = after.slice(0, nextDate ? nextDate.index : after.length);
    const wanted = rest.trim().split(/\s+/).length;
    let cut = 0;
    let seen = 0;
    for (const piece of reach.matchAll(/\s*\S+/g)) {
      if (seen === wanted) break;
      cut = (piece.index ?? 0) + piece[0].length;
      seen += 1;
    }
    kept = after.slice(cut);
  }
  const middle = rest ? ` ${rest.trim()}` : "";
  return `${text.slice(0, target.index)}${number}${middle}${kept}`.replace(/\s+/g, " ").trim();
}

/** Puts a new hour into the time already in `text` ("at 5 pm" + "6" -> "at 6 pm"). */
function replaceTime(text: string, hour: string, minutes: string | undefined, meridiem: string | undefined): string | null {
  const hit = chrono.parse(text).find((h) => h.start.isCertain("hour"));
  if (!hit) return null;
  const next = hit.text.replace(
    /\d{1,2}(?::\d{2})?(\s*(?:a\.?m\.?|p\.?m\.?))?/i,
    (_all, oldMeridiem: string | undefined) => `${hour}${minutes ? `:${minutes}` : ""}${meridiem ? ` ${meridiem}` : (oldMeridiem ?? "")}`,
  );
  return `${text.slice(0, hit.index)}${next}${text.slice(hit.index + hit.text.length)}`;
}

/** Swaps the date or time phrase in `text` for another one ("tomorrow" + "Friday"). */
function replaceWhen(text: string, when: string): string | null {
  const incoming = chrono.parse(when)[0];
  if (!incoming || incoming.text.length < when.trim().length - 4) return null;
  const hasHour = incoming.start.isCertain("hour");
  const hasDay = incoming.start.isCertain("day") || incoming.start.isCertain("weekday");

  const old = chrono
    .parse(text)
    .find((h) => (hasHour && h.start.isCertain("hour")) || (hasDay && (h.start.isCertain("day") || h.start.isCertain("weekday"))));
  if (!old) return `${text} ${when.trim()}`;

  // A new day keeps the old time of day: "tomorrow at 5 pm" + "Friday" -> "Friday at 5 pm".
  let replacement = when.trim();
  if (hasDay && !hasHour && old.start.isCertain("hour")) {
    const oldTime = old.text.match(/(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?/i)?.[0];
    if (oldTime) replacement = `${replacement} ${/^at\b/i.test(oldTime) ? oldTime : `at ${oldTime}`}`;
  }
  return `${text.slice(0, old.index)}${replacement}${text.slice(old.index + old.text.length)}`;
}

/** Applies one correction (`fix`) to the sentence that came before it. Null when it can't tell what changed. */
export function amendSentence(before: string, fix: string, startsNewTask: RegExp): string | null {
  const text = before.replace(/[\s,.;:!?—-]+$/, "");
  const body = fix.replace(/^[\s,.;:!?—-]+|[\s,.;:!?—-]+$/g, "").replace(/^(?:to|for)\s+/i, "");
  if (!text || !body) return null;

  const time = body.match(BARE_TIME);
  if (time && chrono.parse(text).some((h) => h.start.isCertain("hour"))) {
    const done = replaceTime(text, time[1], time[2], time[3]?.toLowerCase().replace(/\./g, ""));
    if (done) return done;
  }
  if (LEADING_QUANTITY.test(body)) {
    const done = replaceQuantity(text, body);
    if (done) return done;
  }
  if (PRIORITY_ONLY.test(body)) return `${text} ${body}`;
  const when = replaceWhen(text, body);
  if (when) return when;
  // "no, buy six eggs": a whole new version of the task.
  if (startsNewTask.test(body) && body.split(/\s+/).length >= 2) return body;
  return null;
}

/**
 * Resolves every "…, no make it …" in a sentence and returns the cleaned sentence.
 * `newTaskAfter` marks where a correction ends and another task begins ("… and I need to call mom").
 */
export function resolveSelfCorrections(input: string, newTaskAfter: RegExp, startsNewTask: RegExp): string {
  let text = input;
  for (let round = 0; round < 4; round++) {
    const match = MARKER.exec(text);
    if (!match?.groups) break;
    const { sep, hard, pointer } = match.groups;
    const hasBreak = /[.,;:!?—-]/.test(sep);
    // Without punctuation, "no" and "actually" need a pointer ("make it ...") to count.
    if (!hard && !hasBreak && !pointer) break;

    const start = match.index;
    const rest = text.slice(start + match[0].length);
    if (NOT_A_CORRECTION.test(rest)) break;

    const boundary = rest.search(newTaskAfter);
    const fix = boundary === -1 ? rest : rest.slice(0, boundary);
    const remainder = boundary === -1 ? "" : rest.slice(boundary);

    const before = text.slice(0, start);
    const merged = amendSentence(before, fix, startsNewTask);
    if (merged === null) break;
    text = `${merged}${remainder}`;
  }
  return text;
}
