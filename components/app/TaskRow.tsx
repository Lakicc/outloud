"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { ListIcon, NoteIcon, RepeatIcon, TrashIcon } from "@/components/Icons";
import { rightLabel, subtitleParts } from "@/lib/format";
import type { Task } from "@/lib/types";
import { WrittenText } from "./WrittenText";

const EASE = [0.22, 1, 0.36, 1] as const;

/** How long the completion animation plays before the task moves to "Completed". */
const COMPLETE_DELAY = 1000;

const TONE: Record<Task["priority"], { tile: string; ring: string }> = {
  high: { tile: "bg-tile-high", ring: "border-[#e8694a]" },
  normal: { tile: "bg-brand-tint", ring: "border-brand/45" },
  low: { tile: "bg-tile-low", ring: "border-faint" },
};

interface TaskRowProps {
  task: Task;
  now: number;
  activeTag: string | null;
  onToggle: () => void;
  onRemove: () => void;
  onOpen: () => void;
  onTag: (tag: string) => void;
  /** Position among tasks that were just added (0, 1, 2…), or -1 for an existing task. */
  writeIn?: number;
  ref?: Ref<HTMLLIElement>;
}

export function TaskRow({ task, now, activeTag, onToggle, onRemove, onOpen, onTag, writeIn = -1, ref }: TaskRowProps) {
  const [pending, setPending] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const checked = task.done || pending;
  const tone = TONE[task.priority];
  const right = rightLabel(task, now);
  const parts = subtitleParts(task, now);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleToggle = () => {
    if (task.done) {
      onToggle();
      return;
    }
    // Clicking again while the animation plays cancels the completion.
    if (pending) {
      window.clearTimeout(timer.current);
      setPending(false);
      return;
    }
    setPending(true);
    timer.current = window.setTimeout(onToggle, COMPLETE_DELAY);
  };

  // Keyboard: arrows move between tasks, X completes, E edits, Delete removes.
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const all = Array.from(document.querySelectorAll<HTMLElement>("[data-task-focus]"));
      const next = all[all.indexOf(e.currentTarget) + (e.key === "ArrowDown" ? 1 : -1)];
      next?.focus();
    } else if (e.key === "x" || e.key === "X") {
      e.preventDefault();
      handleToggle();
    } else if (e.key === "e" || e.key === "E") {
      e.preventDefault();
      onOpen();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onRemove();
    }
  };

  return (
    <motion.li
      ref={ref}
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 28, scale: 0.97, transition: { duration: 0.35, ease: EASE } }}
      transition={{ duration: 0.5, ease: EASE, layout: { duration: 0.45, ease: EASE } }}
      className="group relative"
    >
      {/* Hover surface: a soft card that eases in behind the row */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-3 inset-y-0 scale-[0.98] rounded-[22px] bg-card opacity-0 shadow-[0_1px_2px_rgba(16,18,40,0.04),0_10px_28px_-14px_rgba(40,55,130,0.25)] ring-1 ring-edge transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-focus-within:scale-100 group-focus-within:opacity-100 group-hover:scale-100 group-hover:opacity-100"
      />

      <div className="relative flex items-center gap-4 py-3">
        <motion.button
          type="button"
          onClick={handleToggle}
          aria-label={task.done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
          aria-pressed={checked}
          initial={false}
          animate={{ scale: checked ? [1, 0.86, 1.1, 1] : 1 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          whileTap={{ scale: 0.92 }}
          className="relative grid size-[44px] shrink-0 place-items-center rounded-[13px]"
        >
          <span className={`absolute inset-0 rounded-[13px] ${tone.tile}`} />

          {/* Fill that opens from the center */}
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 rounded-[13px] bg-brand"
            initial={false}
            animate={{
              clipPath: checked ? "circle(75% at 50% 50%)" : "circle(0% at 50% 50%)",
            }}
            transition={{ duration: 0.45, ease: EASE }}
          />

          {/* One-shot ring that radiates out on completion */}
          <AnimatePresence initial={false}>
            {checked && (
              <motion.span
                key="burst"
                aria-hidden="true"
                className="absolute inset-0 rounded-[13px] border-2 border-brand"
                initial={{ scale: 1, opacity: 0.5 }}
                animate={{ scale: 1.7, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            )}
          </AnimatePresence>

          <span
            aria-hidden="true"
            className={`relative size-[20px] rounded-full border-2 bg-card/40 transition-[opacity,transform,background-color] duration-300 group-hover:bg-card ${tone.ring} ${
              checked ? "scale-50 opacity-0" : "scale-100 opacity-100"
            }`}
          />

          <svg
            viewBox="0 0 24 24"
            className="absolute size-[22px] text-white"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <motion.path
              d="m5 12.5 4.5 4.5L19 7.5"
              initial={false}
              animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
              transition={{ duration: 0.38, delay: checked ? 0.15 : 0, ease: EASE }}
            />
          </svg>
        </motion.button>

        <div
          onClick={onOpen}
          className={`min-w-0 flex-1 cursor-pointer transition-opacity duration-500 ${checked ? "opacity-60" : "opacity-100"}`}
        >
          <p className="truncate text-[16px] font-semibold leading-tight">
            <button
              type="button"
              data-task-focus
              onKeyDown={onKeyDown}
              aria-label={`Open “${task.title}”`}
              className="relative max-w-full cursor-pointer truncate rounded-sm text-left align-top"
            >
              <span className={`transition-colors duration-500 ${checked ? "text-muted" : "text-ink"}`}>
                {writeIn >= 0 ? <WrittenText text={task.title} delay={0.15 + writeIn * 0.4} slow /> : task.title}
              </span>
              {/* Strike-through that draws left to right */}
              <motion.span
                aria-hidden="true"
                className="absolute left-0 top-[55%] h-[1.5px] w-full origin-left rounded-full bg-muted"
                initial={false}
                animate={{ scaleX: checked ? 1 : 0 }}
                transition={{ duration: 0.45, delay: checked ? 0.1 : 0, ease: EASE }}
              />
            </button>
          </p>
          <p className="mt-0.5 flex items-center gap-x-1.5 truncate text-[14px] text-muted">
            {task.notes && (
              <motion.span
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 24, delay: writeIn >= 0 ? 0.5 : 0 }}
                title="Has a description"
                role="img"
                aria-label="Has a description"
                className="inline-flex h-[18px] shrink-0 items-center rounded-full bg-brand-tint px-1.5 text-brand-ink"
              >
                <NoteIcon className="size-3" />
              </motion.span>
            )}
            {task.subtasks && task.subtasks.length > 0 && (
              <span
                title="Checklist progress"
                className="inline-flex h-[18px] shrink-0 items-center gap-1 rounded-full bg-hover px-1.5 text-[12px] font-medium tabular-nums text-ink/70"
              >
                <ListIcon className="size-3" />
                {task.subtasks.filter((s) => s.done).length}/{task.subtasks.length}
              </span>
            )}
            {task.repeat && <RepeatIcon className="size-3.5 shrink-0" />}
            {parts.map((part, i) => (
              <span key={part} className="shrink-0">
                {i > 0 && <span className="mr-1.5">·</span>}
                {part}
              </span>
            ))}
            {task.tags.map((tag, i) => (
              <button
                key={tag}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTag(tag);
                }}
                aria-label={`Filter by #${tag}`}
                aria-pressed={activeTag === tag}
                className={`shrink-0 rounded-md px-1 transition-colors duration-200 hover:bg-hover hover:text-ink ${
                  activeTag === tag ? "bg-brand-tint text-brand-ink" : ""
                }`}
              >
                {(parts.length > 0 || i > 0) && <span className="mr-1 text-muted">·</span>}#{tag}
              </button>
            ))}
            {parts.length === 0 && task.tags.length === 0 && !task.repeat && !task.notes && !task.subtasks?.length && <span>Inbox</span>}
          </p>
        </div>

        {right && (
          <span
            className={`shrink-0 text-[20px] font-normal tracking-tight tabular-nums transition-colors duration-500 ${
              checked ? "text-faint" : "text-ink"
            }`}
          >
            {right}
          </span>
        )}

        <button
          type="button"
          onClick={onRemove}
          aria-label={`Delete “${task.title}”`}
          className="grid size-8 shrink-0 place-items-center rounded-full text-faint opacity-0 transition-[opacity,color,background-color] duration-200 hover:bg-hover hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
        >
          <TrashIcon className="size-4" />
        </button>
      </div>
    </motion.li>
  );
}
