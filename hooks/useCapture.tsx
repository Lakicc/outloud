"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { ShowToast } from "@/hooks/useToast";
import { useVoice } from "@/hooks/useVoice";
import { correctionTarget, parseCorrection } from "@/lib/correct";
import { dueLabel } from "@/lib/format";
import { flipMeridiem, parseTask, parseTasks } from "@/lib/parse";
import { usePrefs } from "@/lib/prefs";
import { addTasks, getTasks, removeTask, restoreTask, updateTask } from "@/lib/tasks-store";
import type { ParsedTask, Task } from "@/lib/types";

/** How long "Heard: ..." stays up before a voice task is added. */
export const REVIEW_MS = 2600;

/** Everything between saying or typing a sentence and it landing on the list. */
export function useCapture(showToast: ShowToast, inputRef: RefObject<HTMLInputElement | null>) {
  const prefs = usePrefs();
  const [value, setValue] = useState("");
  const [review, setReview] = useState<{ id: number; text: string } | null>(null);
  const [flipFor, setFlipFor] = useState<string | null>(null);
  /** Ids of tasks that were just added, in order; their titles animate in. */
  const [fresh, setFresh] = useState<string[]>([]);
  const freshTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(freshTimer.current), []);

  /** "no, make it 6" changes the task you just added instead of making a new one. */
  const applyCorrection = useCallback(
    (raw: string): boolean => {
      const stamp = Date.now();
      const target = correctionTarget(getTasks(), stamp);
      if (!target) return false;
      const fix = parseCorrection(raw, target, stamp);
      if (!fix) return false;

      setValue("");
      setFlipFor(null);

      if (fix.kind === "remove") {
        removeTask(target.id);
        showToast(
          <>
            Removed <span className="font-semibold">{target.title}</span>
          </>,
          [{ label: "Undo", run: () => restoreTask(target) }],
        );
        return true;
      }

      const before: Partial<Task> = {
        title: target.title,
        due: target.due,
        hasTime: target.hasTime,
        priority: target.priority,
        remindedFor: target.remindedFor,
      };
      updateTask(target.id, { ...fix.patch, remindedFor: undefined });
      const changed = { ...target, ...fix.patch };
      const due = dueLabel(changed, stamp);
      showToast(
        <>
          Updated <span className="font-semibold">{changed.title}</span>
          {fix.patch.priority && <span className="opacity-60"> · {fix.patch.priority} priority</span>}
          {due && !fix.patch.title && <span className="opacity-60"> · {due}</span>}
        </>,
        [{ label: "Undo", run: () => updateTask(target.id, before) }],
      );
      return true;
    },
    [showToast],
  );

  const submit = useCallback(
    (raw: string) => {
      if (applyCorrection(raw)) return;
      const parsed: ParsedTask[] = prefs.multi
        ? parseTasks(raw)
        : [parseTask(raw)].filter((t): t is ParsedTask => t !== null);
      if (parsed.length === 0) return;
      if (flipFor === raw && parsed.length === 1) parsed[0] = flipMeridiem(parsed[0]);

      const created = addTasks(parsed);
      setValue("");
      setFlipFor(null);

      // Let the new rows write their titles in, one after another.
      setFresh(created.map((t) => t.id));
      window.clearTimeout(freshTimer.current);
      freshTimer.current = window.setTimeout(() => setFresh([]), 3000);

      const stamp = Date.now();
      const undo = { label: "Undo", run: () => created.forEach((t) => removeTask(t.id)) };
      if (created.length === 1) {
        const due = dueLabel(created[0], stamp);
        showToast(
          <>
            Added <span className="font-semibold">{created[0].title}</span>
            {due && <span className="opacity-60"> · {due}</span>}
          </>,
          [undo],
        );
      } else {
        showToast(
          <>
            Added <span className="font-semibold">{created.length} tasks</span>
            <span className="opacity-60"> · {created.map((t) => t.title).join(", ")}</span>
          </>,
          [undo],
        );
      }
    },
    [prefs.multi, flipFor, showToast, applyCorrection],
  );

  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  }, [submit]);

  const onVoiceFinal = useCallback(
    (text: string) => {
      if (prefs.reviewVoice) setReview({ id: Date.now(), text });
      else submitRef.current(text);
    },
    [prefs.reviewVoice],
  );

  const voice = useVoice(onVoiceFinal, prefs.voiceEngine === "device");
  const { toggle: toggleVoice } = voice;
  const display = voice.listening ? voice.interim : review ? review.text : value;

  // Add what was heard after a short moment, unless it is cancelled or edited.
  useEffect(() => {
    if (!review) return;
    const id = window.setTimeout(() => {
      submitRef.current(review.text);
      setReview(null);
    }, REVIEW_MS);
    return () => window.clearTimeout(id);
  }, [review]);

  const handleMic = useCallback(() => {
    // Tapping the mic for the next task keeps the one still waiting in review.
    if (review) {
      submitRef.current(review.text);
      setReview(null);
    }
    toggleVoice();
  }, [toggleVoice, review]);

  /* ------------------------ editing what's there ---------------------- */

  const type = useCallback((next: string) => {
    setReview(null);
    setValue(next);
  }, []);

  const cancelReview = useCallback(() => setReview(null), []);

  const editReview = () => {
    if (!review) return;
    setValue(review.text);
    setReview(null);
    inputRef.current?.focus();
  };

  const confirmReview = () => {
    if (!review) return;
    submit(review.text);
    setReview(null);
  };

  /** Whether the preview shows the other half of the day. */
  const flipped = flipFor !== null && flipFor === display;
  const toggleFlip = () => setFlipFor(flipped ? null : display);

  return {
    voice,
    /** What the input shows: the words being heard, those under review, or what was typed. */
    display,
    review,
    fresh,
    flipped,
    toggleFlip,
    type,
    submit,
    handleMic,
    editReview,
    cancelReview,
    confirmReview,
  };
}
