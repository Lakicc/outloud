"use client";

import { motion } from "framer-motion";
import { useEffect, type RefObject } from "react";
import { ListIcon, MicIcon, PlusIcon } from "@/components/Icons";

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onMic: () => void;
  listening: boolean;
  supported: boolean;
  /** Replaces the placeholder while a voice model downloads or audio is transcribed. */
  status?: string | null;
  multi: boolean;
  onToggleMulti: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

const BAR_DELAYS = [0, 0.15, 0.3, 0.1, 0.25];

export function Composer({
  value,
  onChange,
  onSubmit,
  onMic,
  listening,
  supported,
  status,
  multi,
  onToggleMulti,
  inputRef,
}: ComposerProps) {
  // Keep the newest words in view while dictating, and fade whichever edge has more text behind it.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    if (listening) el.scrollLeft = el.scrollWidth;

    const update = () => {
      const left = el.scrollLeft > 4 ? 28 : 0;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4 ? 28 : 0;
      const mask =
        left || right
          ? `linear-gradient(to right, transparent 0, #000 ${left}px, #000 calc(100% - ${right}px), transparent 100%)`
          : "none";
      el.style.maskImage = mask;
      el.style.webkitMaskImage = mask;
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    return () => el.removeEventListener("scroll", update);
  }, [value, listening, inputRef]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="relative"
    >
      <div className="flex h-[52px] items-center gap-3 rounded-full bg-card/90 pl-5 pr-2 shadow-[0_1px_2px_rgba(16,18,40,0.05),0_12px_32px_-12px_rgba(60,70,140,0.22)] ring-1 ring-edge backdrop-blur-md transition-[box-shadow] duration-300 focus-within:shadow-[0_1px_2px_rgba(16,18,40,0.05),0_14px_36px_-10px_rgba(27,61,242,0.28)] focus-within:ring-brand/40">
        <PlusIcon className="size-[18px] shrink-0 text-muted" />

        <input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          readOnly={listening}
          placeholder={
            status ??
            (listening
              ? "Listening… say “that’s it” when you’re done"
              : multi
                ? "Say or type one or more tasks"
                : "Add a task, or tap the mic and speak")
          }
          aria-label="New task"
          autoComplete="off"
          spellCheck={false}
          style={{ scrollBehavior: "smooth" }}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-muted"
        />

        {listening && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex h-5 items-center gap-[3px] text-brand"
            aria-hidden="true"
          >
            {BAR_DELAYS.map((delay, i) => (
              <span key={i} className="wave-bar" style={{ animationDelay: `${delay}s` }} />
            ))}
          </motion.div>
        )}

        <button
          type="button"
          onClick={onToggleMulti}
          aria-pressed={multi}
          aria-label="Split one sentence into multiple tasks"
          title={
            multi
              ? "Multiple tasks: on. One sentence can become several tasks."
              : "Multiple tasks: off. One sentence is one task."
          }
          className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium transition-[background-color,color,transform] duration-300 active:scale-95 sm:px-3 ${
            multi ? "bg-brand-tint text-brand-ink" : "text-muted hover:bg-hover hover:text-ink"
          }`}
        >
          <ListIcon className="size-4" />
          <span className="hidden sm:inline">Multi</span>
        </button>

        <button
          type="button"
          onClick={onMic}
          disabled={!supported}
          aria-label={listening ? "Stop listening" : "Start voice input"}
          aria-pressed={listening}
          title={supported ? "Voice input (M)" : "Voice input isn't supported in this browser"}
          className={`relative grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
            listening ? "bg-brand text-white" : "text-ink/70 hover:bg-hover hover:text-ink"
          }`}
        >
          {listening && (
            <span
              className="absolute inset-0 rounded-full bg-brand"
              style={{ animation: "pulse-ring 1.6s ease-out infinite" }}
              aria-hidden="true"
            />
          )}
          <MicIcon className="relative size-[18px]" />
        </button>
      </div>
    </form>
  );
}
