"use client";

import { useSyncExternalStore } from "react";
import { useSpeech } from "./useSpeech";
import { useWhisper } from "./useWhisper";

const noopSubscribe = () => () => {};

/** `?engine=whisper` forces the in-browser model, which is how the fallback is tested in Chrome. */
function forcedWhisper(): boolean {
  return new URLSearchParams(window.location.search).get("engine") === "whisper";
}

/**
 * Voice input. Uses the browser's own speech recognition when it exists
 * (Chrome, Edge, Safari) and falls back to Whisper running on-device (Firefox,
 * or anywhere the person switches to it because the browser's engine fails).
 */
export function useVoice(onFinal: (text: string) => void, preferDevice = false) {
  const browser = useSpeech(onFinal);
  const whisper = useWhisper(onFinal);
  const forced = useSyncExternalStore(noopSubscribe, forcedWhisper, () => false);

  const useBrowser = browser.supported && !((forced || preferDevice) && whisper.supported);
  const engine = useBrowser ? "browser" : whisper.supported ? "whisper" : ("none" as const);
  /** Both engines exist, so there is something to switch between. */
  const canChoose = browser.supported && whisper.supported;

  if (engine === "whisper") {
    return {
      engine,
      supported: true,
      listening: whisper.listening,
      interim: "",
      statusText: whisper.statusText,
      error: whisper.error,
      canChoose,
      offerDevice: false,
      toggle: whisper.toggle,
    };
  }

  return {
    engine,
    supported: engine === "browser",
    listening: browser.listening,
    interim: browser.interim,
    statusText: null,
    error: browser.error,
    canChoose,
    offerDevice: canChoose && browser.struggled,
    toggle: browser.toggle,
  };
}
