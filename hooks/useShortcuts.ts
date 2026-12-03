"use client";

import { useEffect } from "react";

/** Ctrl/Cmd + K for commands, M for the mic, N or / for a new task, Escape to drop what was heard. */
export function useShortcuts({
  togglePalette,
  toggleMic,
  focusInput,
  reviewing,
  cancelReview,
}: {
  togglePalette: () => void;
  toggleMic: () => void;
  focusInput: () => void;
  reviewing: boolean;
  cancelReview: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        togglePalette();
        return;
      }
      if (e.key === "Escape" && reviewing) {
        cancelReview();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
      if (typing || el?.closest("[role=dialog]")) return;
      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        toggleMic();
      } else if (e.key === "/" || e.key === "n" || e.key === "N") {
        e.preventDefault();
        focusInput();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePalette, toggleMic, focusInput, reviewing, cancelReview]);
}
