"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useMemo } from "react";
import { CheckIcon, CloseIcon } from "@/components/Icons";
import { GROUP_ORDER, focusSummary, greeting, groupOf, sortTasks, type Group } from "@/lib/format";
import { setPref, type Prefs } from "@/lib/prefs";
import type { Task } from "@/lib/types";
import { FocusCard } from "./FocusCard";
import { TaskGroups, type TaskRowHandlers } from "./TaskGroups";
import { ViewSwitch } from "./ViewSwitch";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Everything under the input: the greeting, the day's summary and the tasks. */
export function TaskList({
  tasks,
  now,
  hydrated,
  view,
  filterTag,
  onFilter,
  showDone,
  onToggleDone,
  onClearDone,
  fresh,
  ...rows
}: Omit<TaskRowHandlers, "onTag"> & {
  tasks: Task[];
  /** Null until the page is running. */
  now: number | null;
  hydrated: boolean;
  view: Prefs["view"];
  filterTag: string | null;
  onFilter: (tag: string | null) => void;
  showDone: boolean;
  onToggleDone: () => void;
  onClearDone: () => void;
  fresh: string[];
}) {
  const clock = now ?? 0;

  const visible = useMemo(
    () => (filterTag ? tasks.filter((t) => t.tags.includes(filterTag)) : tasks),
    [tasks, filterTag],
  );

  const grouped = useMemo(() => {
    const map: Record<Group, Task[]> = { overdue: [], today: [], upcoming: [], someday: [], done: [] };
    for (const t of visible) map[groupOf(t, clock)].push(t);
    for (const g of GROUP_ORDER) map[g].sort(sortTasks);
    return map;
  }, [visible, clock]);

  const focus = useMemo(() => focusSummary(tasks, clock), [tasks, clock]);
  const todayOnly = view === "today" && !filterTag;
  const laterCount = grouped.upcoming.length + grouped.someday.length;
  const open = visible.length - grouped.done.length;
  const empty = hydrated && tasks.length === 0;
  const todayOpen = grouped.overdue.length + grouped.today.length;
  const allClear = hydrated && tasks.length > 0 && todayOpen === 0 && !filterTag;

  const toggleTag = useCallback((tag: string) => onFilter(filterTag === tag ? null : tag), [filterTag, onFilter]);

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: hydrated ? 1 : 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="mt-7"
      aria-label="Your tasks"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="whitespace-nowrap text-[24px] font-semibold leading-none tracking-tight sm:text-[28px]">
          {now != null ? greeting(now) : " "}
        </h2>
        {tasks.length > 0 && (
          <div className="flex items-center gap-3">
            {open > 0 && <span className="hidden whitespace-nowrap text-[14px] text-muted sm:inline">{open} open</span>}
            <ViewSwitch value={view} />
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {filterTag && (
          <motion.div
            key="filter"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-2.5 pt-4">
              <button
                type="button"
                onClick={() => onFilter(null)}
                aria-label={`Clear filter #${filterTag}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-brand-tint px-3 py-1 text-[13px] font-medium text-brand-ink transition-opacity hover:opacity-80"
              >
                #{filterTag}
                <CloseIcon className="size-3.5" />
              </button>
              <span className="text-[13px] text-muted">
                {visible.length} of {tasks.length} tasks
              </span>
            </div>
          </motion.div>
        )}
        {allClear && (
          <motion.p
            key="clear"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex items-center gap-2.5 pt-4 text-[15px] text-muted"
          >
            <span className="grid size-6 place-items-center rounded-full bg-brand-tint text-brand-ink">
              <CheckIcon className="size-3.5" />
            </span>
            You&apos;re all clear for today.
            {todayOnly && laterCount > 0 && (
              <button
                type="button"
                onClick={() => setPref("view", "all")}
                className="font-medium text-brand-ink underline-offset-2 hover:underline"
              >
                {laterCount} more later
              </button>
            )}
          </motion.p>
        )}
        {hydrated && !filterTag && focus.overdue + focus.today > 0 && (
          <div key="focus" className="pt-4">
            <FocusCard focus={focus} now={clock} onOpen={rows.onOpen} />
          </div>
        )}
      </AnimatePresence>

      {!empty && (
        <TaskGroups
          {...rows}
          grouped={grouped}
          clock={clock}
          todayOnly={todayOnly}
          showDone={showDone}
          onToggleDone={onToggleDone}
          onClearDone={onClearDone}
          activeTag={filterTag}
          fresh={fresh}
          onTag={toggleTag}
        />
      )}
    </motion.section>
  );
}
