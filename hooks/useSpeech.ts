"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { silenceMs, stripEndPhrase, tidyTranscript } from "@/lib/transcript";
import { logVoice } from "@/lib/voice-log";
import { isMobileBrowser, speechLang } from "@/lib/voice-platform";

interface SRResult {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string };
}

interface SREvent {
  resultIndex: number;
  results: { length: number; [index: number]: SRResult };
}

interface SRInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onaudiostart?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onresult: ((event: SREvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SRConstructor = new () => SRInstance;

declare global {
  interface Window {
    SpeechRecognition?: SRConstructor;
    webkitSpeechRecognition?: SRConstructor;
  }
}

const noopSubscribe = () => () => {};

function getConstructor(): SRConstructor | undefined {
  return window.SpeechRecognition ?? window.webkitSpeechRecognition;
}

function messageFor(code: string): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow it in your browser's site settings.";
    case "no-speech":
      return "Didn't catch anything. Try again.";
    case "audio-capture":
      return "No microphone found.";
    case "network":
      return "The speech service can't be reached. Check your connection.";
    case "language-not-supported":
      return "This browser's voice input doesn't support English here.";
    case "aborted":
      return null;
    default:
      return "Something went wrong with voice input.";
  }
}

/** How long to wait for the first words. (After that, `silenceMs` decides per sentence.) */
export const SILENCE_BEFORE_SPEECH_MS = 10000;
/** Errors that make another attempt pointless. */
const FATAL = new Set(["not-allowed", "service-not-allowed", "audio-capture", "network", "language-not-supported"]);
/** Errors where the browser's engine is the problem, so the on-device one is worth offering. */
const ENGINE_FAULT = new Set(["service-not-allowed", "network", "language-not-supported"]);
/** An engine that hasn't even started after this long is stuck: replace it. */
const START_TIMEOUT_MS = 3000;
const MAX_STUCK_RESTARTS = 3;
/**
 * Whether an engine has started on this page. Until one has, a slow start is probably
 * the permission prompt, which must not be interrupted.
 */
let startedBefore = false;

/** Detaches an engine and releases the microphone. Phones go deaf on the next one otherwise. */
function release(rec: SRInstance | null) {
  if (!rec) return;
  rec.onstart = rec.onresult = rec.onerror = rec.onend = null;
  rec.onaudiostart = rec.onspeechstart = null;
  try {
    rec.abort();
  } catch {
    /* already gone */
  }
}

interface Session {
  /** The engine currently listening. Every restart gets a new one. */
  rec: SRInstance | null;
  watchdog: number | undefined;
  stuck: number;
  runs: number;
  /** True until the person stops, the silence timer fires, or a fatal error happens. */
  active: boolean;
  finalText: string;
  interimText: string;
  timer: number | undefined;
  fallback: number | undefined;
  /** The microphone itself is unavailable, so another engine would not help. */
  blocked: boolean;
  delivered: boolean;
}

/**
 * Browser speech recognition that waits for the person to finish. The engine
 * ends on its own at the first pause, so this keeps it running (restarting it
 * when it quits), joins the pieces, and only finishes when the mic is tapped
 * again or a few seconds pass with no speech.
 */
export function useSpeech(onFinal: (text: string) => void) {
  const supported = useSyncExternalStore(
    noopSubscribe,
    () => getConstructor() !== undefined,
    () => false,
  );

  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** The browser's engine just failed or heard nothing. */
  const [struggled, setStruggled] = useState(false);

  const session = useRef<Session | null>(null);
  const callback = useRef(onFinal);

  useEffect(() => {
    callback.current = onFinal;
  }, [onFinal]);

  const finish = useCallback((s: Session) => {
    if (s.delivered) return;
    s.delivered = true;
    s.active = false;
    window.clearTimeout(s.timer);
    window.clearTimeout(s.fallback);
    window.clearTimeout(s.watchdog);
    release(s.rec);
    s.rec = null;
    if (session.current === s) session.current = null;
    setListening(false);
    setInterim("");
    const text = stripEndPhrase(tidyTranscript(`${s.finalText} ${s.interimText}`)).text;
    logVoice(`finished: ${text ? `"${text}"` : "nothing heard"}`);
    if (text) {
      callback.current(text);
      return;
    }
    // Never end silently: say so, and keep a more specific error if there is one.
    setError((current) => current ?? messageFor("no-speech"));
    if (!s.blocked) setStruggled(true);
  }, []);

  const stop = useCallback(() => {
    const s = session.current;
    if (!s || !s.active) return;
    s.active = false;
    window.clearTimeout(s.timer);
    window.clearTimeout(s.watchdog);
    logVoice("stopping");
    try {
      s.rec?.stop();
    } catch {
      /* already stopped */
    }
    // If the engine never reports back (it was between restarts), finish anyway.
    s.fallback = window.setTimeout(() => finish(s), 1500);
  }, [finish]);

  const start = useCallback(() => {
    const Ctor = getConstructor();
    if (!Ctor || session.current) return;

    setError(null);
    setStruggled(false);
    setInterim("");

    const mobile = isMobileBrowser(navigator.userAgent, navigator.maxTouchPoints);
    const s: Session = {
      rec: null,
      watchdog: undefined,
      stuck: 0,
      runs: 0,
      active: true,
      finalText: "",
      interimText: "",
      timer: undefined,
      fallback: undefined,
      blocked: false,
      delivered: false,
    };
    session.current = s;

    const armSilenceTimer = (ms: number) => {
      window.clearTimeout(s.timer);
      s.timer = window.setTimeout(stop, ms);
    };

    /** Keep words the engine never marked as final before moving to a new one. */
    const keepInterim = () => {
      if (!s.interimText) return;
      s.finalText += ` ${s.interimText}`;
      s.interimText = "";
    };

    /** Starts a fresh engine for this session, releasing the previous one first. */
    const launch = () => {
      release(s.rec);
      const rec = new Ctor();
      s.rec = rec;
      const run = ++s.runs;

      rec.lang = speechLang(navigator.language);
      rec.interimResults = true;
      // Phones repeat or swallow results in continuous mode; one phrase at a time, restarted, works.
      rec.continuous = !mobile;
      rec.maxAlternatives = 1;

      const alive = () => window.clearTimeout(s.watchdog);

      rec.onstart = () => {
        alive();
        startedBefore = true;
        logVoice(`#${run} started`);
        setListening(true);
      };
      rec.onaudiostart = () => logVoice(`#${run} microphone on`);
      rec.onspeechstart = () => logVoice(`#${run} hears speech`);
      rec.onresult = (event) => {
        alive();
        let interimText = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const piece = result[0].transcript;
          logVoice(`#${run} ${result.isFinal ? "final" : "interim"} "${piece}"`);
          if (result.isFinal) s.finalText += ` ${piece}`;
          else interimText += piece;
        }
        s.interimText = interimText;
        const { text: heard, ended } = stripEndPhrase(tidyTranscript(`${s.finalText} ${s.interimText}`));
        setInterim(heard);
        if (!s.active) return;
        if (ended) {
          // "...and that's it": no need to wait for silence.
          window.clearTimeout(s.timer);
          stop();
        } else if (heard) {
          armSilenceTimer(silenceMs(heard));
        }
      };
      rec.onerror = (event) => {
        alive();
        logVoice(`#${run} error ${event.error}`);
        // "no-speech": the engine gave up waiting; our timer decides when we do.
        if (event.error === "no-speech") return;
        if (event.error === "not-allowed" || event.error === "audio-capture") s.blocked = true;
        if (ENGINE_FAULT.has(event.error)) setStruggled(true);
        if (event.error === "aborted") return;
        setError(messageFor(event.error));
        if (FATAL.has(event.error)) {
          s.active = false;
          // Not every phone follows an error with "end".
          s.fallback = window.setTimeout(() => finish(s), 800);
        }
      };
      rec.onend = () => {
        alive();
        logVoice(`#${run} ended`);
        keepInterim();
        if (!s.active) return finish(s);
        // The engine stopped by itself (pause, time limit). Pick up where we left off.
        s.watchdog = window.setTimeout(
          () => {
            if (s.active) launch();
          },
          mobile ? 250 : 120,
        );
      };

      try {
        rec.start();
      } catch (error) {
        logVoice(`#${run} start failed: ${error instanceof Error ? error.name : "unknown"}`);
      }
      if (!startedBefore) return;
      s.watchdog = window.setTimeout(() => {
        if (!s.active) return;
        logVoice(`#${run} did not start in time`);
        if (++s.stuck > MAX_STUCK_RESTARTS) {
          setError(messageFor("unknown"));
          setStruggled(true);
          finish(s);
        } else {
          launch();
        }
      }, START_TIMEOUT_MS);
    };

    armSilenceTimer(SILENCE_BEFORE_SPEECH_MS);
    launch();
  }, [stop, finish]);

  const toggle = useCallback(() => {
    const current = session.current;
    if (current?.active) {
      stop();
      return;
    }
    // A session still winding down shouldn't swallow the tap.
    if (current) finish(current);
    start();
  }, [start, stop, finish]);

  useEffect(
    () => () => {
      const s = session.current;
      if (!s) return;
      s.active = false;
      s.delivered = true;
      window.clearTimeout(s.timer);
      window.clearTimeout(s.fallback);
      window.clearTimeout(s.watchdog);
      release(s.rec);
      session.current = null;
    },
    [],
  );

  return { supported, listening, interim, error, struggled, toggle };
}
