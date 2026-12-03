/** Words that are legitimately doubled in English ("I had had enough"). */
const REAL_DOUBLES = new Set(["had", "that", "is", "was", "do", "can"]);

const NUMBER_WORDS = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";
const CLOCK = `(?:\\d{1,2}(?::\\d{2})?|${NUMBER_WORDS})\\s?(?:a\\.?\\s?m\\.?|p\\.?\\s?m\\.?)`;

/** Things speech engines often get wrong when someone dictates a task. */
const FIXES: Array<[RegExp, string | ((...m: string[]) => string)]> = [
  // "5 a m", "5 a.m.", "5 P. M." -> "5 am" / "5 pm"
  // (only spaced or dotted forms, so "4pm" and "5 pm" are left exactly as they are)
  [/(\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b)\s*([ap])(?:\.\s?m\b\.?|\s+m\b)/gi, (_m, n, x) => `${n} ${x.toLowerCase()}m`],
  // "appointment in 5 am" -> "at 5 am": nobody means "in" a clock time
  [new RegExp(`\\b(?:in|on)\\s+(${CLOCK})`, "gi"), "at $1"],
  // "to morrow", "tomorow", "2morrow", "tomorrows"
  [/\b(?:to[\s-]?morr?ow|tomm?or?row|2\s?morrow|tomorow)\b/gi, "tomorrow"],
  [/\bto[\s-]?night\b/gi, "tonight"],
  [/\bto\s+day\b(?=\W*$|\s+(?:at|by|before|after)\b)/gi, "today"],
  // "next weak", "this weak"
  [/\b(next|this|last|every|per|each|a)\s+weak\b/gi, "$1 week"],
  [/\b(next|this|last|every)\s+mont\b/gi, "$1 month"],
  // "by groceries" -> "buy groceries"
  [/\bby\s+(groceries|grocery|milk|bread|eggs|food|tickets?|flowers|coffee|supplies|gifts?|presents?|a\s+gift|a\s+present|new\b)/gi, "buy $1"],
  // "at for pm", "at ate", "at too" when a number word was heard as its homophone
  [/\bat\s+for\s+(?=\d|a\.?m|p\.?m)/gi, "at 4 "],
  [/\bat\s+(?:ate|eight)\s+(?=a\.?m|p\.?m)/gi, "at 8 "],
  [/\b(?:hash\s?tag|hash\s?tags)\s+/gi, "#"],
];

/** Fixes common mishearings in dictated tasks. */
export function fixMisheard(text: string): string {
  let out = text;
  for (const [pattern, replacement] of FIXES) {
    out = out.replace(pattern, replacement as string);
  }
  return out;
}

/**
 * Cleans up what a speech engine heard before it reaches the parser:
 * mishearings, fillers ("um", "uh"), stutters ("b-b-book", "I I need") and stray spacing.
 */
export function tidyTranscript(text: string): string {
  return (
    fixMisheard(text)
      // "b-b-book" -> "book"
      .replace(/\b([a-z])(?:-\1)*-(\1[a-z']*)/gi, "$2")
      // fillers
      .replace(/\b(?:u+m+|u+h+|e+r+m+|h+m+)\b[,.]?/gi, " ")
      // immediate repeats: "I I need to to book" -> "I need to book"
      .replace(/\b([a-z']+)(?:\s+\1\b)+/gi, (match, word: string) =>
        REAL_DOUBLES.has(word.toLowerCase()) ? match : word,
      )
      .replace(/\s+/g, " ")
      .trim()
  );
}

/* ------------------------------ finishing ------------------------------ */

const END_PHRASE =
  /[\s,.;!]*(?:\b(?:and|so|ok(?:ay)?|yeah)\s+)?\b(?:that(?:'s|s| is| will be)\s+(?:it|all)(?:\s+for\s+now)?|i(?:'m| am)\s+(?:done|finished)|all\s+done|that\s+is\s+everything|that(?:'s|s)\s+everything)\W*$/i;

/** Detects "...and that's it" at the end and removes it. */
export function stripEndPhrase(text: string): { text: string; ended: boolean } {
  const match = END_PHRASE.exec(text);
  if (!match) return { text, ended: false };
  return { text: text.slice(0, match.index).replace(/[\s,.;!]+$/, "").trim(), ended: true };
}

/** Last words that mean the sentence isn't finished yet. */
const DANGLING =
  /\b(?:and|or|but|then|at|to|on|in|for|by|with|before|after|until|the|a|an|my|our|every|each|next|this|from|of|about|also|plus|need|needs|have|has|want|remind\s+me|i|i'm|call|buy|book|meet)\W*$/i;

/** A clear date or time at the end suggests a finished thought. */
const ENDS_COMPLETE = new RegExp(
  `(?:${CLOCK}|\\d{1,2}\\s?(?:o'?clock)|noon|midnight|tonight|today|tomorrow|this\\s+(?:morning|afternoon|evening|weekend)|next\\s+\\w+|(?:mon|tues|wednes|thurs|fri|satur|sun)day|week|month)\\W*$`,
  "i",
);

export const SILENCE_QUICK_MS = 1400;
export const SILENCE_DEFAULT_MS = 2200;
export const SILENCE_PATIENT_MS = 5000;

/**
 * How long to keep waiting for more speech after the last words.
 * Quick when the sentence sounds done, patient when it trails off mid-thought.
 */
export function silenceMs(text: string): number {
  const t = text.trim();
  if (!t) return SILENCE_PATIENT_MS;
  if (DANGLING.test(t)) return SILENCE_PATIENT_MS;
  if (ENDS_COMPLETE.test(t) && t.split(/\s+/).length >= 3) return SILENCE_QUICK_MS;
  return SILENCE_DEFAULT_MS;
}
