import { persisted } from "./persisted";

export type ThemePref = "system" | "light" | "dark";

export interface Prefs {
  /** Split one sentence into several tasks. */
  multi: boolean;
  /** Show what was heard for a moment before a voice task is added. */
  reviewVoice: boolean;
  theme: ThemePref;
  reminders: boolean;
  view: "all" | "today";
}

const DEFAULTS: Prefs = { multi: true, reviewVoice: true, theme: "system", reminders: true, view: "all" };

const store = persisted<Prefs>("outloud.prefs.v1", DEFAULTS, (raw) => ({
  ...DEFAULTS,
  ...(raw && typeof raw === "object" ? (raw as Partial<Prefs>) : {}),
}));

export const usePrefs = store.use;
export const usePrefsReady = store.useReady;
export const getPrefs = store.get;

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]) {
  store.set({ ...store.get(), [key]: value });
}
