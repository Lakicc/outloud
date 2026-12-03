import { silenceMs, stripEndPhrase, tidyTranscript } from "@shared/transcript";
import { requireOptionalNativeModule } from "expo";
import type { ExpoSpeechRecognitionModule as SpeechModule } from "expo-speech-recognition";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Live voice input through the phone's own speech engine.
 *
 * The engine is a native module. It exists in a build of this app, but not inside
 * Expo Go, where `speech` is null and the keyboard's dictation key does the job.
 */
const speech: typeof SpeechModule | null = requireOptionalNativeModule("ExpoSpeechRecognition")
  ? // Loaded only when present: importing it in Expo Go would crash the app.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require("expo-speech-recognition") as typeof import("expo-speech-recognition")).ExpoSpeechRecognitionModule
  : null;

export const hasLiveVoice = speech !== null;

/** Give up if nothing at all is heard for this long. */
const NOTHING_HEARD_MS = 8000;

export function useLiveVoice(onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);

  const session = useRef({ active: false, finals: [] as string[], partial: "" });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const final = useRef(onFinal);
  useEffect(() => {
    final.current = onFinal;
  }, [onFinal]);

  const heard = () => [...session.current.finals, session.current.partial].join(" ").replace(/\s+/g, " ").trim();

  const stopAfter = useCallback((ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => speech?.stop(), ms);
  }, []);

  useEffect(() => {
    if (!speech) return;
    const subscriptions = [
      speech.addListener("result", (event) => {
        if (!session.current.active) return;
        const text = event.results[0]?.transcript ?? "";
        if (event.isFinal) {
          session.current.finals.push(text);
          session.current.partial = "";
        } else {
          session.current.partial = text;
        }
        const all = heard();
        setInterim(all);
        if (stripEndPhrase(all).ended) stopAfter(250);
        else stopAfter(silenceMs(all));
      }),
      speech.addListener("error", (event) => {
        if (event.error === "aborted" || event.error === "no-speech") return;
        setError(
          event.error === "not-allowed"
            ? "Microphone or speech access is off. Allow it in the phone's settings."
            : event.error === "network"
              ? "Speech recognition needs a connection right now."
              : "Voice input stopped. Tap the mic to try again.",
        );
      }),
      speech.addListener("end", () => {
        if (!session.current.active) return;
        session.current.active = false;
        clearTimeout(timer.current);
        const text = stripEndPhrase(tidyTranscript(heard())).text;
        setListening(false);
        setInterim("");
        if (text) final.current(text);
        else setError((current) => current ?? "Didn't catch that. Tap the mic and try again.");
      }),
    ];
    return () => {
      subscriptions.forEach((s) => s.remove());
      clearTimeout(timer.current);
      if (session.current.active) {
        session.current.active = false;
        speech.abort();
      }
    };
  }, [stopAfter]);

  const start = useCallback(async () => {
    if (!speech || session.current.active) return;
    setError(null);
    const permission = await speech.requestPermissionsAsync();
    if (!permission.granted) {
      setError("Microphone or speech access is off. Allow it in the phone's settings.");
      return;
    }
    session.current = { active: true, finals: [], partial: "" };
    setInterim("");
    setListening(true);
    speech.start({
      lang: "en-US",
      interimResults: true,
      continuous: true,
      addsPunctuation: true,
      iosTaskHint: "dictation",
    });
    stopAfter(NOTHING_HEARD_MS);
  }, [stopAfter]);

  /** Finish now and keep what was heard. */
  const stop = useCallback(() => speech?.stop(), []);

  /** Throw away what was heard. */
  const cancel = useCallback(() => {
    session.current.active = false;
    clearTimeout(timer.current);
    speech?.abort();
    setListening(false);
    setInterim("");
  }, []);

  return { available: hasLiveVoice, listening, interim, error, start, stop, cancel, clearError: () => setError(null) };
}
