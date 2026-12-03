import { describe, expect, it } from "vitest";
import { isMobileBrowser, speechLang } from "../lib/voice-platform";

describe("speechLang", () => {
  it("keeps a supported English region", () => {
    expect(speechLang("en-GB")).toBe("en-GB");
    expect(speechLang("en-us")).toBe("en-US");
  });

  it("falls back to US English otherwise", () => {
    for (const tag of ["sq-AL", "en-AL", "de-DE", "en", undefined]) expect(speechLang(tag)).toBe("en-US");
  });
});

describe("isMobileBrowser", () => {
  it("spots phones and tablets", () => {
    expect(isMobileBrowser("Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile")).toBe(true);
    expect(isMobileBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari")).toBe(true);
    expect(isMobileBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari", 5)).toBe(true);
  });

  it("leaves desktops alone", () => {
    expect(isMobileBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140")).toBe(false);
    expect(isMobileBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari", 0)).toBe(false);
  });
});
