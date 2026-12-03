"use client";

import { motion } from "framer-motion";
import { ChevronIcon } from "@/components/Icons";
import { dueLabel, type Focus } from "@/lib/format";

const EASE = [0.22, 1, 0.36, 1] as const;

/** What matters right now: overdue and today's tasks, how far along you are, and what is next. */
export function FocusCard({ focus, now, onOpen }: { focus: Focus; now: number; onOpen: (id: string) => void }) {
  const open = focus.overdue + focus.today;
  const total = open + focus.doneToday;
  const ratio = total === 0 ? 0 : focus.doneToday / total;
  const next = focus.next;
  const nextDue = next ? dueLabel(next, now) : null;

  return (
    <motion.section
      aria-label="Today at a glance"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4, transition: { duration: 0.2 } }}
      transition={{ duration: 0.5, ease: EASE }}
      className="rounded-[22px] bg-card p-4 shadow-[0_1px_2px_rgba(16,18,40,0.04),0_10px_28px_-16px_rgba(40,55,130,0.25)] ring-1 ring-edge sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        {focus.overdue > 0 && (
          <span className="inline-flex items-center rounded-full bg-tile-high px-2.5 py-0.5 text-[13px] font-medium text-alert">
            {focus.overdue} overdue
          </span>
        )}
        {focus.today > 0 && (
          <span className="inline-flex items-center rounded-full bg-brand-tint px-2.5 py-0.5 text-[13px] font-medium text-brand-ink">
            {focus.today} today
          </span>
        )}
        {focus.doneToday > 0 && (
          <span className="ml-auto text-[13px] tabular-nums text-muted">
            {focus.doneToday} of {total} done
          </span>
        )}
      </div>

      {focus.doneToday > 0 && (
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-hover" aria-hidden="true">
          <motion.div
            className="h-full origin-left rounded-full bg-brand"
            initial={false}
            animate={{ scaleX: ratio }}
            transition={{ duration: 0.6, ease: EASE }}
          />
        </div>
      )}

      {next && (
        <button
          type="button"
          onClick={() => onOpen(next.id)}
          className="group mt-3.5 flex w-full items-center gap-3 rounded-xl text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] font-medium text-muted">Up next</span>
            <span className="mt-0.5 block truncate text-[16px] font-semibold leading-snug">{next.title}</span>
          </span>
          {nextDue && <span className="shrink-0 text-[14px] text-muted">{nextDue}</span>}
          <ChevronIcon className="size-4 shrink-0 -rotate-90 text-faint transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-ink" />
        </button>
      )}
    </motion.section>
  );
}
