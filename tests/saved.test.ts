import { describe, expect, it } from "vitest";
import { readSaved } from "../lib/saved";

const storage = (items: Record<string, string>) => ({ getItem: (key: string) => items[key] ?? null });

describe("readSaved", () => {
  it("reads what was saved under the old name", () => {
    expect(readSaved(storage({ "murmur.tasks.v1": "old" }), "outloud.tasks.v1")).toBe("old");
  });

  it("prefers the new name once something is saved there, even an empty list", () => {
    const both = storage({ "murmur.tasks.v1": "old", "outloud.tasks.v1": "[]" });
    expect(readSaved(both, "outloud.tasks.v1")).toBe("[]");
  });

  it("returns null when nothing was saved", () => {
    expect(readSaved(storage({}), "outloud.tasks.v1")).toBeNull();
  });
});
