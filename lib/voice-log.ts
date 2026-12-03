/**
 * A running log of what the browser's speech engine did, shown on screen when the app is
 * opened with `?voicelog=1`. Phones have no console, so this is how voice bugs get seen.
 */

const MAX_LINES = 60;
const EMPTY: readonly string[] = [];

let lines: readonly string[] = EMPTY;
let startedAt = 0;
const listeners = new Set<() => void>();

export function voiceLogEnabled(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).has("voicelog");
}

export function logVoice(message: string) {
  if (!voiceLogEnabled()) return;
  const now = Date.now();
  startedAt ||= now;
  lines = [...lines, `${((now - startedAt) / 1000).toFixed(1)}s ${message}`].slice(-MAX_LINES);
  listeners.forEach((l) => l());
}

export function subscribeVoiceLog(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const voiceLogSnapshot = () => lines;
export const emptyVoiceLog = () => EMPTY;
