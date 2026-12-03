"use client";

import { useSyncExternalStore } from "react";
import { readSaved } from "./saved";
import { PREFS_KEY } from "./theme-script";

export type Theme = "light" | "dark";

export interface Prefs {
  /** Split one sentence into several tasks. */
  multi: boolean;
  /** Show "Heard: ..." for a moment before a voice task is added. */
  reviewVoice: boolean;
  theme: Theme;
  /** Fire reminders when a task comes due. */
  reminders: boolean;
  /** "today" shows only what is overdue or due today. */
  view: "all" | "today";
  /** This device gets reminders from the server even when Outloud is closed. */
  push: boolean;
  /** "device" uses the on-device model even where the browser has its own voice input. */
  voiceEngine: "browser" | "device";
}

const DEFAULTS: Prefs = { multi: true, reviewVoice: true, theme: "light", reminders: false, view: "all", push: false, voiceEngine: "browser" };

let prefs: Prefs = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function applyTheme() {
  document.documentElement.dataset.appTheme = prefs.theme;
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
  // Earlier versions could save "system", which is no longer a choice.
  if (prefs.theme !== "dark") prefs = { ...prefs, theme: "light" };
  applyTheme();
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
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
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
  if (key === "theme") applyTheme();
  listeners.forEach((l) => l());
}
