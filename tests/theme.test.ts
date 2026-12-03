import { describe, expect, it } from "vitest";
import { PREFS_KEY, THEME_BOOT_SCRIPT } from "../lib/theme-script";

/** Runs the boot script for a visitor with these saved preferences, and says which theme it set. */
function bootTheme(saved: object | null): string | undefined {
  const page = { documentElement: { dataset: {} as Record<string, string> } };
  const storage = { getItem: (key: string) => (saved && key === PREFS_KEY ? JSON.stringify(saved) : null) };
  new Function("localStorage", "document", THEME_BOOT_SCRIPT)(storage, page);
  return page.documentElement.dataset.appTheme;
}

describe("theme before first paint", () => {
  it("is light unless dark was picked", () => {
    expect(bootTheme(null)).toBe("light");
    expect(bootTheme({ multi: false })).toBe("light");
    expect(bootTheme({ theme: "light" })).toBe("light");
    // Earlier versions could save "system".
    expect(bootTheme({ theme: "system", themeChosen: true })).toBe("light");
  });

  it("keeps dark once picked", () => {
    expect(bootTheme({ theme: "dark" })).toBe("dark");
  });
});
