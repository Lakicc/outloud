import { describe, expect, it } from "vitest";
import { PREFS_KEY, THEME_BOOT_SCRIPT } from "../lib/theme-script";

/** Runs the boot script for a visitor with these saved preferences, and says which theme it set. */
function bootTheme(saved: object | null, systemDark: boolean): string | undefined {
  const page = { documentElement: { dataset: {} as Record<string, string> } };
  const storage = { getItem: (key: string) => (saved && key === PREFS_KEY ? JSON.stringify(saved) : null) };
  new Function("localStorage", "matchMedia", "document", THEME_BOOT_SCRIPT)(storage, () => ({ matches: systemDark }), page);
  return page.documentElement.dataset.appTheme;
}

describe("theme before first paint", () => {
  it("starts light, even on a dark system", () => {
    expect(bootTheme(null, true)).toBe("light");
    expect(bootTheme({ multi: false }, true)).toBe("light");
    // Saved by an earlier version, where "system" was the default nobody had to pick.
    expect(bootTheme({ theme: "system" }, true)).toBe("light");
  });

  it("keeps what the visitor chose", () => {
    expect(bootTheme({ theme: "dark" }, false)).toBe("dark");
    expect(bootTheme({ theme: "system", themeChosen: true }, true)).toBe("dark");
    expect(bootTheme({ theme: "system", themeChosen: true }, false)).toBe("light");
  });
});
