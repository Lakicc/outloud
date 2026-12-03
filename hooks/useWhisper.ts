"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { stripEndPhrase, tidyTranscript } from "@/lib/transcript";

type Status = "idle" | "listening" | "loading" | "transcribing";

const MAX_RECORDING_MS = 60_000;
const noopSubscribe = () => () => {};

function canRecord(): boolean {
  return (
    typeof MediaRecorder !== "undefined" &&
    typeof WebAssembly === "object" &&
    !!navigator.mediaDevices?.getUserMedia
  );
}

async function decode(blob: Blob): Promise<Float32Array> {
  const buffer = await blob.arrayBuffer();
  const context = new AudioContext({ sampleRate: 16_000 });
  try {
    const audio = await context.decodeAudioData(buffer);
    return audio.getChannelData(0).slice();
  } finally {
    void context.close();
  }
}

/** How long a pause after speech ends the recording. */
const PAUSE_MS = 2500;

/**
 * Calls `onPause` once the person has spoken and then gone quiet. Returns a cleanup.
 * Where audio analysis isn't available, the person just taps the mic to finish.
 */
function watchForPause(media: MediaStream, onPause: () => void): () => void {
  try {
    const context = new AudioContext();
    void context.resume();
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    context.createMediaStreamSource(media).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let floor = 0.01;
    let spoke = false;
    let quietSince = 0;
    const id = window.setInterval(() => {
      if (context.state !== "running") return;
      analyser.getFloatTimeDomainData(samples);
      const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
      if (level > Math.max(0.025, floor * 3)) {
        spoke = true;
        quietSince = 0;
        return;
      }
      floor = floor * 0.95 + level * 0.05;
      if (!spoke) return;
      quietSince ||= Date.now();
      if (Date.now() - quietSince >= PAUSE_MS) onPause();
    }, 150);
    return () => {
      window.clearInterval(id);
      void context.close();
    };
  } catch {
    return () => {};
  }
}

/** Whisper's blank-audio markers, such as "[BLANK_AUDIO]" or "(music)". */
function clean(text: string): string {
  return text.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

type WorkerMessage =
  | { type: "progress"; progress: number }
  | { type: "ready" }
  | { type: "result"; id: number; text: string }
  | { type: "error"; message: string };

/**
 * Speech to text on the user's device, as a fallback for browsers without SpeechRecognition.
 * Records with MediaRecorder, then transcribes with Whisper in a Web Worker.
 */
export function useWhisper(onFinal: (text: string) => void) {
  const supported = useSyncExternalStore(noopSubscribe, canRecord, () => false);

  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const worker = useRef<Worker | null>(null);
  const modelReady = useRef(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const stopTimer = useRef<number | undefined>(undefined);
  const stopWatching = useRef<(() => void) | null>(null);
  const requestId = useRef(0);
  const callback = useRef(onFinal);

  useEffect(() => {
    callback.current = onFinal;
  }, [onFinal]);

  const ensureWorker = useCallback((): Worker => {
    if (worker.current) return worker.current;

    const w = new Worker(new URL("../lib/whisper.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === "progress") {
        setProgress(message.progress);
      } else if (message.type === "ready") {
        modelReady.current = true;
      } else if (message.type === "result") {
        if (message.id !== requestId.current) return;
        setStatus("idle");
        const text = stripEndPhrase(tidyTranscript(clean(message.text))).text;
        if (text) callback.current(text);
        else setError("Didn't catch anything. Try again.");
      } else if (message.type === "error") {
        setStatus("idle");
        setError("The voice model couldn't load. Check your connection and try again.");
      }
    };
    worker.current = w;
    return w;
  }, []);

  const stopStream = useCallback(() => {
    window.clearTimeout(stopTimer.current);
    stopWatching.current?.();
    stopWatching.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  const start = useCallback(async () => {
    setError(null);
    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Microphone access is blocked. Allow it in your browser's site settings.");
      return;
    }
    stream.current = media;

    // Start downloading the model while the person is still talking.
    const w = ensureWorker();
    if (!modelReady.current) w.postMessage({ type: "load" });

    const chunks: Blob[] = [];
    const rec = new MediaRecorder(media);
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = async () => {
      stopStream();
      recorder.current = null;
      if (chunks.length === 0) {
        setStatus("idle");
        return;
      }
      setStatus(modelReady.current ? "transcribing" : "loading");
      try {
        const audio = await decode(new Blob(chunks, { type: rec.mimeType }));
        const id = ++requestId.current;
        w.postMessage({ type: "transcribe", id, audio }, [audio.buffer]);
        setStatus("transcribing");
      } catch {
        setStatus("idle");
        setError("Couldn't read that recording. Try again.");
      }
    };

    recorder.current = rec;
    rec.start();
    setStatus("listening");
    const finishRecording = () => {
      if (rec.state === "recording") rec.stop();
    };
    stopTimer.current = window.setTimeout(finishRecording, MAX_RECORDING_MS);
    stopWatching.current = watchForPause(media, finishRecording);
  }, [ensureWorker, stopStream]);

  const toggle = useCallback(() => {
    if (status === "listening") recorder.current?.stop();
    else if (status === "idle") void start();
  }, [start, status]);

  useEffect(
    () => () => {
      stopStream();
      recorder.current = null;
      worker.current?.terminate();
      worker.current = null;
    },
    [stopStream],
  );

  const statusText =
    status === "loading"
      ? `Loading voice model… ${progress}%`
      : status === "transcribing"
        ? "Transcribing…"
        : null;

  return { supported, listening: status === "listening", statusText, error, toggle };
}
