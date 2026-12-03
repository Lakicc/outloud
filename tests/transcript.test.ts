import { describe, expect, it } from "vitest";
import { parseTask } from "../lib/parse";
import {
  SILENCE_DEFAULT_MS,
  SILENCE_PATIENT_MS,
  SILENCE_QUICK_MS,
  fixMisheard,
  silenceMs,
  stripEndPhrase,
  tidyTranscript,
} from "../lib/transcript";

describe("tidyTranscript", () => {
  it("removes fillers", () => {
    expect(tidyTranscript("um I need to uh book an appointment")).toBe("I need to book an appointment");
  });

  it("collapses repeated words from a stutter", () => {
    expect(tidyTranscript("I I need to to book")).toBe("I need to book");
  });

  it("collapses hyphenated stutters", () => {
    expect(tidyTranscript("I need to b-b-book it")).toBe("I need to book it");
    expect(tidyTranscript("w-w-what time")).toBe("what time");
  });

  it("keeps words that really are doubled", () => {
    expect(tidyTranscript("I said that that works")).toBe("I said that that works");
  });

  it("joins speech segments that arrive separately", () => {
    expect(tidyTranscript("I need to book an appointment   at 5 am")).toBe("I need to book an appointment at 5 am");
  });

  it("leaves a normal sentence alone", () => {
    expect(tidyTranscript("Buy groceries tomorrow at 4pm")).toBe("Buy groceries tomorrow at 4pm");
  });

  it("feeds the parser a clean sentence", () => {
    const parsed = parseTask(tidyTranscript("um I I need to b-b-book an appointment at 5 am"), new Date(2026, 11, 3, 1));
    expect(parsed?.title.toLowerCase()).toContain("book an appointment");
    expect(parsed?.hasTime).toBe(true);
  });
});

describe("fixMisheard", () => {
  it("turns 'in 5 am' into 'at 5 am'", () => {
    expect(fixMisheard("book an appointment in 5 am")).toBe("book an appointment at 5 am");
    expect(fixMisheard("lunch on 12:30 pm")).toBe("lunch at 12:30 pm");
    expect(fixMisheard("call mom in five pm")).toBe("call mom at five pm");
  });

  it("does not touch real 'in' phrases", () => {
    expect(fixMisheard("call mom in 5 minutes")).toBe("call mom in 5 minutes");
    expect(fixMisheard("move in 2 days")).toBe("move in 2 days");
  });

  it("normalises spoken am/pm", () => {
    expect(fixMisheard("meeting at 5 a m")).toBe("meeting at 5 am");
    expect(fixMisheard("meeting at 5 P.M.")).toBe("meeting at 5 pm");
  });

  it("repairs split or misspelled day words", () => {
    expect(fixMisheard("call dad to morrow")).toBe("call dad tomorrow");
    expect(fixMisheard("gym to night")).toBe("gym tonight");
    expect(fixMisheard("review next weak")).toBe("review next week");
  });

  it("fixes 'by' before shopping words", () => {
    expect(fixMisheard("by groceries tomorrow")).toBe("buy groceries tomorrow");
    expect(fixMisheard("stand by the door")).toBe("stand by the door");
  });

  it("parses the user's example correctly end to end", () => {
    const parsed = parseTask(tidyTranscript("I need to book an appointment in 5 am"), new Date(2026, 11, 3, 1));
    expect(parsed?.hasTime).toBe(true);
    expect(new Date(parsed!.due!).getHours()).toBe(5);
    expect(parsed?.title.toLowerCase()).toBe("book an appointment");
  });
});

describe("stripEndPhrase", () => {
  it.each([
    ["Buy milk tomorrow and that's it", "Buy milk tomorrow"],
    ["Call Sam at 5 pm, that's all.", "Call Sam at 5 pm"],
    ["Pay rent I'm done", "Pay rent"],
    ["Email Ana that is it", "Email Ana"],
    ["Book a table okay that's all for now", "Book a table"],
  ])("%s", (input, expected) => {
    expect(stripEndPhrase(input)).toEqual({ text: expected, ended: true });
  });

  it("ignores them in the middle of a sentence", () => {
    expect(stripEndPhrase("Tell him that's all fine tomorrow").ended).toBe(false);
    expect(stripEndPhrase("Buy milk").ended).toBe(false);
  });

  it("handles the phrase alone", () => {
    expect(stripEndPhrase("that's it")).toEqual({ text: "", ended: true });
  });
});

describe("silenceMs", () => {
  it("is patient when the sentence trails off", () => {
    expect(silenceMs("I need to book")).toBe(SILENCE_PATIENT_MS);
    expect(silenceMs("buy milk and")).toBe(SILENCE_PATIENT_MS);
    expect(silenceMs("meet Sam at")).toBe(SILENCE_PATIENT_MS);
    expect(silenceMs("")).toBe(SILENCE_PATIENT_MS);
  });

  it("is quick when it ends on a date or time", () => {
    expect(silenceMs("book an appointment at 5 am")).toBe(SILENCE_QUICK_MS);
    expect(silenceMs("buy groceries tomorrow")).toBe(SILENCE_QUICK_MS);
    expect(silenceMs("gym on Friday")).toBe(SILENCE_QUICK_MS);
  });

  it("uses a middle value otherwise", () => {
    expect(silenceMs("buy oat milk")).toBe(SILENCE_DEFAULT_MS);
  });
});
