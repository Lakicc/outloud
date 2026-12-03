"use client";

import { useSyncExternalStore } from "react";
import { emptyVoiceLog, subscribeVoiceLog, voiceLogEnabled, voiceLogSnapshot } from "@/lib/voice-log";

const noop = () => () => {};

/** Diagnostic panel for voice input, only with `?voicelog=1`. */
export function VoiceLog() {
  const enabled = useSyncExternalStore(noop, voiceLogEnabled, () => false);
  const lines = useSyncExternalStore(subscribeVoiceLog, voiceLogSnapshot, emptyVoiceLog);
  if (!enabled) return null;

  return (
    <section aria-label="Voice log" className="mt-8 rounded-2xl bg-card p-4 ring-1 ring-edge">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[13px] font-semibold">Voice log</h2>
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText([navigator.userAgent, ...lines].join("\n"))}
          className="rounded-full px-3 py-1 text-[12px] font-medium ring-1 ring-edge hover:bg-hover"
        >
          Copy
        </button>
      </div>
      <p className="mt-2 break-words font-mono text-[10.5px] leading-snug text-muted">{navigator.userAgent}</p>
      <ol className="mt-2 font-mono text-[11px] leading-relaxed">
        {lines.length === 0 && <li className="text-muted">Tap the mic to start.</li>}
        {lines.map((line, i) => (
          <li key={i} className="break-words">
            {line}
          </li>
        ))}
      </ol>
    </section>
  );
}
