/** Small facts about the browser that change how voice input has to be run. */

const ENGLISH = ["en-US", "en-GB", "en-AU", "en-CA", "en-IN", "en-IE", "en-NZ", "en-ZA"];

/**
 * The language to ask the speech service for. The parser reads English, and some phones
 * report a region such as "en-AL" that the service accepts and then returns nothing for.
 */
export function speechLang(preferred: string | undefined): string {
  return ENGLISH.find((tag) => tag.toLowerCase() === preferred?.toLowerCase()) ?? "en-US";
}

/** Phones and tablets, whose speech engines misbehave in continuous mode. */
export function isMobileBrowser(userAgent: string, touchPoints = 0): boolean {
  // iPadOS calls itself a Mac, but a Mac has no touch screen.
  return /Android|iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && touchPoints > 1);
}
