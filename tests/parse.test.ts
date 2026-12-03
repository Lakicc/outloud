import { describe, expect, it } from "vitest";
import { flipMeridiem, parseTask, parseTasks } from "../lib/parse";

// Thursday, 3 December 2026, 10:00 local time.
const NOW = new Date(2026, 11, 3, 10, 0, 0);

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();

describe("parseTask: title cleanup", () => {
  it("returns null for empty input", () => {
    expect(parseTask("   ", NOW)).toBeNull();
  });

  it("strips spoken leads", () => {
    expect(parseTask("Remind me to call the dentist", NOW)?.title).toBe("Call the dentist");
    expect(parseTask("I need to renew my passport", NOW)?.title).toBe("Renew my passport");
    expect(parseTask("don't forget to water the plants", NOW)?.title).toBe("Water the plants");
  });

  it("turns 'I have a meeting' into a title", () => {
    expect(parseTask("I have a meeting tomorrow", NOW)?.title).toBe("Meeting");
  });

  it("keeps words that only look like dates", () => {
    expect(parseTask("Plan the weekend trip", NOW)?.title).toBe("Plan the weekend trip");
    expect(parseTask("Plan the weekend trip", NOW)?.due).toBeNull();
  });
});

describe("parseTask: dates and times", () => {
  it("reads a day and a time", () => {
    const t = parseTask("Call the dentist tomorrow at 3pm", NOW)!;
    expect(t.title).toBe("Call the dentist");
    expect(t.due).toBe(at(2026, 12, 4, 15));
    expect(t.hasTime).toBe(true);
  });

  it("keeps date-only tasks at midnight with no time", () => {
    const t = parseTask("Send the invoice by Friday", NOW)!;
    expect(t.due).toBe(at(2026, 12, 4));
    expect(t.hasTime).toBe(false);
  });

  it("joins a day and a separate time of day", () => {
    const t = parseTask("I have tomorrow a meeting at 6 am", NOW)!;
    expect(t.title).toBe("Meeting");
    expect(t.due).toBe(at(2026, 12, 4, 6));
    expect(t.hasTime).toBe(true);
  });

  it("reads 'on the 1st' as the next first of the month", () => {
    const t = parseTask("Pay rent on the 1st", NOW)!;
    expect(t.title).toBe("Pay rent");
    expect(t.due).toBe(at(2027, 1, 1));
    expect(t.hasTime).toBe(false);
  });

  it("uses this month when the day is still ahead", () => {
    expect(parseTask("Submit report by the 20th", NOW)!.due).toBe(at(2026, 12, 20));
  });

  it("leaves 'the 3rd of March' to the date library", () => {
    expect(parseTask("Dentist the 3rd of March", NOW)!.due).toBe(at(2027, 3, 3));
  });
});

describe("parseTask: ambiguous times", () => {
  it("flags a time without am/pm", () => {
    expect(parseTask("Call Sam tomorrow at 6", NOW)?.ambiguousTime).toBe(true);
  });

  it("does not flag explicit times", () => {
    expect(parseTask("Call Sam tomorrow at 6pm", NOW)?.ambiguousTime).toBeUndefined();
    expect(parseTask("Call Sam tomorrow at 18:00", NOW)?.ambiguousTime).toBeUndefined();
    expect(parseTask("Call Sam tomorrow at 6 in the morning", NOW)?.ambiguousTime).toBeUndefined();
  });

  it("flips between morning and evening", () => {
    const t = parseTask("Call Sam tomorrow at 6am", NOW)!;
    expect(flipMeridiem(t).due).toBe(at(2026, 12, 4, 18));
    expect(flipMeridiem(flipMeridiem(t)).due).toBe(t.due);
  });
});

describe("parseTask: priority and tags", () => {
  it("detects priority words and removes them from the title", () => {
    const t = parseTask("Send the invoice to Marta by Friday, urgent #work", NOW)!;
    expect(t.title).toBe("Send the invoice to Marta");
    expect(t.priority).toBe("high");
    expect(t.tags).toEqual(["work"]);
  });

  it("reads low priority", () => {
    const t = parseTask("Plan the weekend trip whenever", NOW)!;
    expect(t.priority).toBe("low");
    expect(t.title).toBe("Plan the weekend trip");
  });

  it("reads spoken hashtags", () => {
    expect(parseTask("Buy oat milk hashtag home", NOW)?.tags).toEqual(["home"]);
  });
});

describe("parseTask: recurrence", () => {
  it("reads daily with a time and starts at the next one", () => {
    const t = parseTask("Take vitamins every day at 8am", NOW)!;
    expect(t.title).toBe("Take vitamins");
    expect(t.repeat).toEqual({ freq: "daily", interval: 1 });
    expect(t.due).toBe(at(2026, 12, 4, 8)); // 8am today already passed
  });

  it("starts today when the time is still ahead", () => {
    expect(parseTask("Stand up every day at 5pm", NOW)!.due).toBe(at(2026, 12, 3, 17));
  });

  it("reads a weekday and lands on it", () => {
    const t = parseTask("Team sync every Monday at 9am", NOW)!;
    expect(t.title).toBe("Team sync");
    expect(t.repeat).toEqual({ freq: "weekly", interval: 1, weekdays: [1] });
    expect(t.due).toBe(at(2026, 12, 7, 9));
  });

  it("reads several weekdays", () => {
    const t = parseTask("Gym every Tuesday and Thursday", NOW)!;
    expect(t.repeat).toEqual({ freq: "weekly", interval: 1, weekdays: [2, 4] });
    expect(t.title).toBe("Gym");
  });

  it("reads weekdays and intervals", () => {
    expect(parseTask("Check email on weekdays", NOW)!.repeat).toEqual({
      freq: "weekly",
      interval: 1,
      weekdays: [1, 2, 3, 4, 5],
    });
    expect(parseTask("Water the plants every 2 weeks", NOW)!.repeat).toEqual({ freq: "weekly", interval: 2 });
    expect(parseTask("Change sheets every other week", NOW)!.repeat).toEqual({ freq: "weekly", interval: 2 });
  });

  it("reads monthly on a day", () => {
    const t = parseTask("Pay rent every month on the 1st", NOW)!;
    expect(t.repeat).toEqual({ freq: "monthly", interval: 1 });
    expect(t.due).toBe(at(2027, 1, 1));
    expect(t.title).toBe("Pay rent");
  });

  it("does not mistake 'month' for Monday", () => {
    expect(parseTask("Review budget every month", NOW)!.repeat).toEqual({ freq: "monthly", interval: 1 });
  });

  it("treats a single 'on Friday' as one date, not a repeat", () => {
    const t = parseTask("Call the dentist on Friday at 3 pm", NOW)!;
    expect(t.repeat).toBeUndefined();
    expect(t.due).toBe(at(2026, 12, 4, 15));
    expect(t.title).toBe("Call the dentist");
  });

  it("repeats on the plural weekday", () => {
    expect(parseTask("Gym on Fridays", NOW)!.repeat).toEqual({ freq: "weekly", interval: 1, weekdays: [5] });
    expect(parseTask("Gym on Mondays and Thursdays", NOW)!.repeat?.weekdays).toEqual([1, 4]);
  });

  it("reads one-word frequencies", () => {
    expect(parseTask("Backup photos weekly", NOW)!.repeat?.freq).toBe("weekly");
    expect(parseTask("Journal daily", NOW)!.repeat?.freq).toBe("daily");
  });
});

describe("parseTask: polite openers", () => {
  it.each([
    ["Can you remind me that I need to buy a new fragrance?", "Buy a new fragrance"],
    ["Could you please remind me to call mom", "Call mom"],
    ["Would you remind me to pay rent", "Pay rent"],
    ["Hey, can you add a task to book the dentist", "Book the dentist"],
    ["I'd like you to remind me to water the plants", "Water the plants"],
    ["Please remind me that I have to renew my passport", "Renew my passport"],
    ["Tomorrow I need to buy a new fragrance", "Buy a new fragrance"],
    ["Remind me that I need to send the invoice please", "Send the invoice"],
  ])("%s", (input, title) => {
    expect(parseTask(input, NOW)!.title).toBe(title);
  });

  it("keeps the date from a polite request", () => {
    const t = parseTask("Could you please remind me to call mom tomorrow at 5pm", NOW)!;
    expect(t.title).toBe("Call mom");
    expect(t.due).toBe(at(2026, 12, 4, 17));
  });
});

describe("parseTask: descriptions", () => {
  it("splits a description after a comma", () => {
    const t = parseTask("I need to buy a new fragrance, the fragrance is called creed aventus", NOW)!;
    expect(t.title).toBe("Buy a new fragrance");
    expect(t.notes).toBe("The fragrance is called Creed Aventus");
  });

  it("splits a description in unpunctuated speech", () => {
    const t = parseTask("I need to buy a new fragrance the fragrance is called creed aventus", NOW)!;
    expect(t.title).toBe("Buy a new fragrance");
    expect(t.notes).toBe("The fragrance is called Creed Aventus");
  });

  it("works with 'and' and a date", () => {
    const t = parseTask("Tomorrow I need to buy a new fragrance and the fragrance is called creed aventus", NOW)!;
    expect(t.title).toBe("Buy a new fragrance");
    expect(t.notes).toBe("The fragrance is called Creed Aventus");
    expect(t.due).toBe(at(2026, 12, 4));
  });

  it("takes an explicit note", () => {
    const t = parseTask("Finish the report. Note: send it to Sara before lunch", NOW)!;
    expect(t.title).toBe("Finish the report");
    expect(t.notes).toBe("Send it to Sara before lunch");
  });

  it("keeps the date and priority out of the description", () => {
    const t = parseTask("Book a table, it should be near the station, tomorrow at 7pm urgent", NOW)!;
    expect(t.title).toBe("Book a table");
    expect(t.priority).toBe("high");
    expect(t.due).toBe(at(2026, 12, 4, 19));
    expect(t.notes).toBe("It should be near the station");
  });

  it.each([
    ["Buy a new car and the car name is mercedes benz", "Buy a new car", "The car name is Mercedes Benz"],
    ["Buy a new car, the car name is Mercedes-Benz", "Buy a new car", "The car name is Mercedes-Benz"],
    ["I need to buy a new phone and the brand is samsung", "Buy a new phone", "The brand is Samsung"],
    ["Order a cake the flavour is chocolate", "Order a cake", "The flavour is Chocolate"],
    ["Book a hotel and the budget is under 200 dollars", "Book a hotel", "The budget is under 200 dollars"],
  ])("reads a spoken detail about the thing: %s", (input, title, notes) => {
    const t = parseTask(input, NOW)!;
    expect(t.title).toBe(title);
    expect(t.notes).toBe(notes);
  });

  it("drops leftovers that say nothing", () => {
    const t = parseTask("Call the dentist, it is urgent", NOW)!;
    expect(t.title).toBe("Call the dentist");
    expect(t.priority).toBe("high");
    expect(t.notes).toBeUndefined();
  });

  it("does not invent a description for a plain list", () => {
    expect(parseTask("Buy milk, eggs and bread", NOW)!.notes).toBeUndefined();
    expect(parseTask("Call mom tomorrow", NOW)!.notes).toBeUndefined();
  });

  it("gives each task in a multi-task sentence its own description", () => {
    const tasks = parseTasks(
      "I need to buy a new fragrance, the fragrance is called creed aventus and as well I need to buy groceries",
      NOW,
    );
    expect(tasks.map((t) => t.title)).toEqual(["Buy a new fragrance", "Buy groceries"]);
    expect(tasks[0].notes).toBe("The fragrance is called Creed Aventus");
    expect(tasks[1].notes).toBeUndefined();
  });
});

describe("parseTask: checklists", () => {
  it("turns a colon list into items", () => {
    const t = parseTask("Buy groceries: milk, eggs, bread", NOW)!;
    expect(t.title).toBe("Buy groceries");
    expect(t.checklist).toEqual(["Milk", "Eggs", "Bread"]);
  });

  it("understands 'and' and keeps the date out of the items", () => {
    const t = parseTask("Buy groceries tomorrow: milk, eggs and bread", NOW)!;
    expect(t.checklist).toEqual(["Milk", "Eggs", "Bread"]);
    expect(t.due).toBe(at(2026, 12, 4));
    expect(t.title).toBe("Buy groceries");
  });

  it("understands spoken cues", () => {
    expect(parseTask("Pack for the trip the list is passport and charger and sunscreen", NOW)!.checklist).toEqual([
      "Passport",
      "Charger",
      "Sunscreen",
    ]);
    expect(parseTask("Buy groceries including milk, eggs and bread", NOW)!.checklist).toHaveLength(3);
  });

  it("handles priority and dates after the list", () => {
    const t = parseTask("Plan the trip: book flights, reserve hotel, rent a car tomorrow urgent", NOW)!;
    expect(t.checklist).toEqual(["Book flights", "Reserve hotel", "Rent a car"]);
    expect(t.priority).toBe("high");
    expect(t.due).toBe(at(2026, 12, 4));
  });

  it("does not mistake times and labels for lists", () => {
    expect(parseTask("Meeting at 5:30pm with Sam", NOW)!.checklist).toBeUndefined();
    expect(parseTask("Call mom: tomorrow at 5pm", NOW)!.checklist).toBeUndefined();
    expect(parseTask("Call mom: tomorrow at 5pm", NOW)!.title).toBe("Call mom");
  });

  it("keeps a single item in the title", () => {
    const t = parseTask("Pay: rent", NOW)!;
    expect(t.checklist).toBeUndefined();
    expect(t.title).toBe("Pay: rent");
  });

  it("works for each task in a multi-task sentence", () => {
    const tasks = parseTasks("Buy groceries: milk, eggs and also call the dentist", NOW);
    expect(tasks.map((t) => t.title)).toEqual(["Buy groceries", "Call the dentist"]);
    expect(tasks[0].checklist).toEqual(["Milk", "Eggs"]);
  });
});

describe("parseTasks: several tasks in one sentence", () => {
  it("splits the example from the app", () => {
    const tasks = parseTasks("I have tomorrow a meeting at 6 am and I need to buy groceries tonight at 4pm", NOW);
    expect(tasks.map((t) => t.title)).toEqual(["Meeting", "Buy groceries"]);
    expect(tasks[0].due).toBe(at(2026, 12, 4, 6));
    expect(tasks[1].due).toBe(at(2026, 12, 3, 16));
  });

  it("splits on 'then' and commas before a new task", () => {
    const tasks = parseTasks("Call mom tomorrow at 5pm, then email Marta by Friday urgent", NOW);
    expect(tasks.map((t) => t.title)).toEqual(["Call mom", "Email Marta"]);
    expect(tasks[1].priority).toBe("high");
  });

  it.each([
    ["Tomorrow I need to buy a new fragrance and as well I need to buy groceries", ["I need to buy a new fragrance", "I need to buy groceries"]],
    ["I need to buy a new fragrance and also I need to call the dentist", ["I need to buy a new fragrance", "Call the dentist"]],
    ["I need to pay rent, as well I need to book a table", ["I need to pay rent", "I need to book a table"]],
    ["Buy a gift plus I need to pick up the cake", ["Buy a gift", "I need to pick up the cake"]],
    ["Call the bank and another thing is I have to renew my passport", ["Call the bank", "Renew my passport"]],
    ["I need to buy groceries tomorrow. Also I'll clean the car", ["I need to buy groceries", "Clean the car"]],
    ["Buy bread and tonight I need to call mom", ["Buy bread", "Call mom"]],
  ])("splits natural phrasing: %s", (input, titles) => {
    const tasks = parseTasks(input, NOW);
    expect(tasks).toHaveLength(titles.length);
    tasks.forEach((t, i) => expect(t.title.toLowerCase()).toContain(titles[i].toLowerCase().replace(/^i need to /, "")));
  });

  it("splits three tasks in a row", () => {
    const tasks = parseTasks(
      "I need to buy groceries and as well I need to call the dentist and also pay the electricity bill",
      NOW,
    );
    expect(tasks).toHaveLength(3);
  });

  it("does not split filler used inside one task", () => {
    expect(parseTasks("Buy milk as well as eggs", NOW)).toHaveLength(1);
    expect(parseTasks("Buy milk and also eggs", NOW)).toHaveLength(1);
    expect(parseTasks("Plan the trip then relax", NOW).length).toBeGreaterThanOrEqual(1);
  });

  it("keeps one task when 'and' joins objects", () => {
    expect(parseTasks("Buy milk and eggs", NOW).map((t) => t.title)).toEqual(["Buy milk and eggs"]);
  });

  it("returns nothing for empty input", () => {
    expect(parseTasks("  ", NOW)).toEqual([]);
  });
});

describe("spoken corrections inside one sentence", () => {
  const title = (text: string) => parseTask(text)?.title;
  const when = (text: string) => parseTask(text, new Date(2026, 11, 3, 10));

  it("replaces a quantity", () => {
    expect(title("Buy five eggs. No, make it 6 eggs")).toBe("Buy 6 eggs");
    expect(title("buy five eggs no make it six eggs")).toBe("Buy six eggs");
    expect(title("buy 2 liters of milk no make it 3 liters of milk")).toBe("Buy 3 liters of milk");
    expect(title("buy five eggs, actually make it 12")).toBe("Buy 12 eggs");
  });

  it("replaces a time but keeps the rest", () => {
    const t = when("meeting tomorrow at 5 pm no make it 6")!;
    expect(t.title).toBe("Meeting");
    expect(new Date(t.due!).getDate()).toBe(4);
    expect(new Date(t.due!).getHours()).toBe(18);
  });

  it("replaces a day and keeps the time", () => {
    const t = when("call mom tomorrow at 5 pm, actually Friday")!;
    expect(t.title).toBe("Call mom");
    expect(new Date(t.due!).getDay()).toBe(5);
    expect(new Date(t.due!).getHours()).toBe(17);
  });

  it("takes a whole new version of the task", () => {
    expect(title("buy milk no make that buy oat milk")).toBe("Buy oat milk");
  });

  it("works with punctuation and several corrections", () => {
    expect(title("Buy five eggs, no, 6 eggs, no wait make it 7 eggs")).toBe("Buy 7 eggs");
  });

  it("stays one task when splitting", () => {
    const tasks = parseTasks("Buy five eggs. No, make it 6 eggs");
    expect(tasks.map((t) => t.title)).toEqual(["Buy 6 eggs"]);
  });

  it("keeps a following task", () => {
    const tasks = parseTasks("buy five eggs no make it 6 eggs and I need to call mom tomorrow");
    expect(tasks.map((t) => t.title)).toEqual(["Buy 6 eggs", "Call mom"]);
  });

  it("leaves ordinary uses of no and actually alone", () => {
    expect(title("No problem, call mom")).toBe("No problem, call mom");
    expect(title("I actually need to buy milk")).toContain("buy milk");
    expect(title("Buy eggs, no one else is coming")).toBe("Buy eggs, no one else is coming");
  });
});
