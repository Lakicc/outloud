"use client";

import { useSyncExternalStore } from "react";
import { readSaved } from "./saved";
import { DEFAULT_THEME, PREFS_KEY } from "./theme-script";

export type Theme = "system" | "light" | "dark";

export interface Prefs {
  /** Split one sentence into several tasks. */
  multi: boolean;
  /** Show "Heard: ..." for a moment before a voice task is added. */
  reviewVoice: boolean;
  theme: Theme;
  /** True once the theme was picked in the app. */
  themeChosen: boolean;
  /** Fire reminders when a task comes due. */
  reminders: boolean;
  /** "today" shows only what is overdue or due today. */
  view: "all" | "today";
  /** This device gets reminders from the server even when Outloud is closed. */
  push: boolean;
  /** "device" uses the on-device model even where the browser has its own voice input. */
  voiceEngine: "browser" | "device";
}

const DEFAULTS: Prefs = { multi: true, reviewVoice: true, theme: DEFAULT_THEME, themeChosen: false, reminders: false, view: "all", push: false, voiceEngine: "browser" };

let prefs: Prefs = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function resolveTheme(theme: Theme): "light" | "dark" {
  if (theme !== "system") return theme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme() {
  document.documentElement.dataset.appTheme = resolveTheme(prefs.theme);
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = readSaved(window.localStorage, PREFS_KEY);
    if (raw) prefs = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Prefs>) };
  } catch {
    prefs = DEFAULTS;
  }
  // "system" used to be the default, saved along with other settings without anyone picking it.
  if (prefs.theme === "system" && !prefs.themeChosen) prefs = { ...prefs, theme: DEFAULT_THEME };
  applyTheme();
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystemChange = () => {
    if (prefs.theme === "system") applyTheme();
  };
  media.addEventListener("change", onSystemChange);

  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onSystemChange);
  };
}

function getSnapshot() {
  load();
  return prefs;
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULTS);
}

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]) {
  load();
  prefs = { ...prefs, [key]: value };
  if (key === "theme") prefs = { ...prefs, themeChosen: true };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
  if (key === "theme") applyTheme();
  listeners.forEach((l) => l());
}
