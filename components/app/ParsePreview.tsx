"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo } from "react";
import { CalendarIcon, FlagIcon, HashIcon, ListIcon, NoteIcon, RepeatIcon } from "@/components/Icons";
import { dueLabel, timeLabel } from "@/lib/format";
import { flipMeridiem, parseTask, parseTasks } from "@/lib/parse";
import { describeRepeat } from "@/lib/recur";
import type { ParsedTask } from "@/lib/types";
import { WrittenText } from "./WrittenText";

const EASE = [0.22, 1, 0.36, 1] as const;

interface Chip {
  key: string;
  label: string;
  icon: "date" | "flag" | "tag" | "repeat" | "note" | "list";
}

/** The details found in a single task, as small labels. */
function chipsFor(shown: ParsedTask, clock: number): Chip[] {
  const list: Chip[] = [];
  const due = dueLabel(shown, clock);
  if (due) list.push({ key: "due", label: due, icon: "date" });
  if (shown.repeat) list.push({ key: "repeat", label: describeRepeat(shown.repeat), icon: "repeat" });
  if (shown.priority !== "normal")
    list.push({
      key: "prio",
      label: shown.priority === "high" ? "High priority" : "Low priority",
      icon: "flag",
    });
  shown.tags.forEach((t) => list.push({ key: `tag-${t}`, label: `#${t}`, icon: "tag" }));
  if (shown.checklist?.length)
    list.push({
      key: "checklist",
      label: `${shown.checklist.length} checklist items`,
      icon: "list",
    });
  if (shown.notes)
    list.push({
      key: "notes",
      label: shown.notes.length > 46 ? `${shown.notes.slice(0, 45).trimEnd()}…` : shown.notes,
      icon: "note",
    });
  return list;
}

/** Shows what the sentence will become while it is typed or spoken, and what went wrong with the mic. */
export function ParsePreview({
  text,
  multi,
  clock,
  flipped,
  onFlip,
  error,
  onTryDevice,
  unsupported,
}: {
  text: string;
  multi: boolean;
  clock: number;
  flipped: boolean;
  onFlip: () => void;
  error: string | null;
  /** Given when the browser's voice input struggles and the on-device model could help. */
  onTryDevice?: () => void;
  unsupported: boolean;
}) {
  const previews = useMemo(
    () => (multi ? parseTasks(text) : [parseTask(text)].filter((t): t is ParsedTask => t !== null)),
    [text, multi],
  );
  const single = previews.length === 1 ? previews[0] : null;
  const shown = single && flipped ? flipMeridiem(single) : single;

  const chips = useMemo(() => (shown ? chipsFor(shown, clock) : []), [shown, clock]);

  const flipLabel = useMemo(() => {
    if (!single?.ambiguousTime || !shown || shown.due == null) return null;
    const other = flipMeridiem(shown);
    return other.due != null ? timeLabel(other.due) : null;
  }, [single, shown]);

  return (
    <div className="min-h-[44px] px-2 pt-3">
      <AnimatePresence initial={false} mode="popLayout">
        {chips.length > 0 && (
          <motion.ul
            key="chips"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex flex-wrap items-center justify-center gap-2"
            aria-label="Detected details"
          >
            {chips.map((c) => (
              <motion.li
                key={c.key}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="inline-flex items-center gap-1.5 rounded-full bg-card/80 px-3 py-1 text-[13px] font-medium text-ink/80 ring-1 ring-edge"
              >
                {c.icon === "date" && <CalendarIcon className="size-3.5 text-brand" />}
                {c.icon === "repeat" && <RepeatIcon className="size-3.5 text-brand" />}
                {c.icon === "flag" && <FlagIcon className="size-3.5 text-[#e8694a]" />}
                {c.icon === "tag" && <HashIcon className="size-3.5 text-muted" />}
                {c.icon === "note" && <NoteIcon className="size-3.5 text-brand" />}
                {c.icon === "list" && <ListIcon className="size-3.5 text-brand" />}
                {c.label}
              </motion.li>
            ))}
            {flipLabel && (
              <motion.li key="flip" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <button
                  type="button"
                  onClick={onFlip}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium text-brand-ink ring-1 ring-brand/40 transition-colors hover:bg-brand-tint"
                >
                  {flipped ? "Undo switch" : `Meant ${flipLabel}?`}
                </button>
              </motion.li>
            )}
          </motion.ul>
        )}
        {previews.length > 1 && (
          <motion.ul
            key="multi"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="mx-auto flex max-w-[480px] flex-col"
            aria-label={`${previews.length} tasks detected`}
          >
            <AnimatePresence initial={false}>
              {previews.map((p, i) => {
                const due = dueLabel(p, clock) ?? "No date";
                return (
                  // The outer item animates height; the card inside keeps its ring uncropped.
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.4, ease: EASE }}
                    className="px-px"
                  >
                    <motion.div
                      layout="position"
                      initial={{ y: 10, scale: 0.98 }}
                      animate={{ y: 0, scale: 1 }}
                      transition={{ duration: 0.45, ease: EASE }}
                      className="mb-1.5 mt-px flex items-start gap-3 rounded-2xl bg-card/80 py-2 pl-2.5 pr-4 text-[14px] ring-1 ring-edge"
                    >
                      <motion.span
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 420, damping: 24, delay: 0.08 }}
                        className="mt-px grid size-6 shrink-0 place-items-center rounded-full bg-brand-tint text-[12px] font-semibold text-brand-ink"
                      >
                        {i + 1}
                      </motion.span>
                      <span className="min-w-0 flex-1 break-words pt-0.5 text-left font-medium leading-5">
                        <WrittenText text={p.title} />
                      </span>
                      {p.repeat && <RepeatIcon className="mt-1 size-3.5 shrink-0 text-brand" />}
                      <span className="shrink-0 pt-0.5 leading-5 text-muted">
                        <motion.span
                          key={due + String(p.ambiguousTime)}
                          className="inline-block"
                          initial={{ opacity: 0, x: 8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.35, delay: 0.12, ease: EASE }}
                        >
                          {due}
                          {p.ambiguousTime && " (am or pm?)"}
                        </motion.span>
                      </span>
                    </motion.div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
        {previews.length <= 1 && chips.length === 0 && error && (
          <motion.p
            key="error"
            role="alert"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-center text-[13px] text-alert"
          >
            {error}
            {onTryDevice && (
              <button
                type="button"
                onClick={onTryDevice}
                className="mx-auto mt-1.5 block text-[13px] font-medium text-brand-ink underline underline-offset-2"
              >
                Try on-device voice
              </button>
            )}
          </motion.p>
        )}
        {previews.length <= 1 && chips.length === 0 && !error && unsupported && (
          <motion.p
            key="unsupported"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-center text-[13px] text-muted"
          >
            This browser can&apos;t record audio. Typing works everywhere.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
