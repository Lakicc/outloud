import { describe, expect, it } from "vitest";
import { decodeShare, encodeShare, payloadFromHash, shareText, shareUrl } from "../lib/share";
import type { Task } from "../lib/types";

const NOW = new Date(2026, 11, 3, 10).getTime();

const groceries: Task = {
  id: "a",
  title: "Buy groceries",
  due: new Date(2026, 11, 4, 17).getTime(),
  hasTime: true,
  priority: "high",
  tags: ["home"],
  done: false,
  createdAt: 1,
  notes: "The oat milk is the green one",
  subtasks: [
    { id: "s1", title: "Milk", done: true },
    { id: "s2", title: "Eggs", done: false },
  ],
};
const plain: Task = { id: "b", title: "Call mum", due: null, hasTime: false, priority: "normal", tags: [], done: false, createdAt: 2 };

describe("shareText", () => {
  it("writes checkboxes, dates and checklist items", () => {
    expect(shareText([groceries, plain], NOW, "Home")).toBe(
      [
        "Home",
        "- [ ] Buy groceries — Tomorrow · 5:00 PM",
        "  The oat milk is the green one",
        "  - [x] Milk",
        "  - [ ] Eggs",
        "- [ ] Call mum",
      ].join("\n"),
    );
  });
});

describe("share links", () => {
  it("round-trips a list through the link payload", async () => {
    const payload = await encodeShare([groceries, plain]);
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = await decodeShare(payload);
    expect(back).toHaveLength(2);
    expect(back![0]).toMatchObject({
      title: "Buy groceries",
      due: groceries.due,
      hasTime: true,
      priority: "high",
      tags: ["home"],
      notes: "The oat milk is the green one",
      done: false,
    });
    expect(back![0].subtasks?.map((s) => [s.title, s.done])).toEqual([
      ["Milk", true],
      ["Eggs", false],
    ]);
    // New ids, so importing never collides with the sender's tasks.
    expect(back![0].id).not.toBe("a");
  });

  it("compresses a long list well under its raw size", async () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ ...plain, id: `x${i}`, title: `Pick up item number ${i} from the shop` }));
    const payload = await encodeShare(many);
    expect(payload.length).toBeLessThan(JSON.stringify(many).length / 3);
  });

  it("rejects things that are not shared lists", async () => {
    expect(await decodeShare("not-a-real-payload")).toBeNull();
    expect(await decodeShare("")).toBeNull();
    expect(await decodeShare(await encodeShare([]))).toBeNull();
  });

  it("builds a fragment link and reads it back", async () => {
    const payload = await encodeShare([plain]);
    const url = shareUrl("https://outloud.example", payload);
    expect(url.startsWith("https://outloud.example/share#d=")).toBe(true);
    expect(payloadFromHash(new URL(url).hash)).toBe(payload);
    expect(payloadFromHash("#other=1")).toBeNull();
  });
});
