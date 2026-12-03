"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronIcon } from "@/components/Icons";
import { GROUP_ORDER, GROUP_TITLES, type Group } from "@/lib/format";
import type { Task } from "@/lib/types";
import { TaskRow } from "./TaskRow";

const EASE = [0.22, 1, 0.36, 1] as const;

export interface TaskRowHandlers {
  onToggle: (task: Task) => void;
  onRemove: (task: Task) => void;
  onOpen: (id: string) => void;
  onTag: (tag: string) => void;
}

/** The list itself: Overdue, Today, Upcoming, No date and Completed. */
export function TaskGroups({
  grouped,
  clock,
  todayOnly,
  showDone,
  onToggleDone,
  onClearDone,
  activeTag,
  fresh,
  onToggle,
  onRemove,
  onOpen,
  onTag,
}: TaskRowHandlers & {
  grouped: Record<Group, Task[]>;
  clock: number;
  todayOnly: boolean;
  showDone: boolean;
  onToggleDone: () => void;
  onClearDone: () => void;
  activeTag: string | null;
  /** Ids of tasks that were just added, in order. */
  fresh: string[];
}) {
  return (
    <div className="relative mt-4">
      <AnimatePresence initial={false} mode="popLayout">
        {GROUP_ORDER.map((group) => {
          if (todayOnly && (group === "upcoming" || group === "someday")) return null;
          const items = grouped[group];
          if (items.length === 0) return null;
          const isDone = group === "done";
          return (
            <motion.section
              key={group}
              layout="position"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.4, ease: EASE }}
              aria-label={GROUP_TITLES[group]}
              className="pb-6"
            >
              <div className="flex items-center justify-between px-0.5">
                {isDone ? (
                  <button
                    type="button"
                    onClick={onToggleDone}
                    aria-expanded={showDone}
                    className="inline-flex items-center gap-1 text-[14px] font-medium text-muted transition-colors hover:text-ink"
                  >
                    {GROUP_TITLES[group]} · {items.length}
                    <ChevronIcon
                      className={`size-4 transition-transform duration-300 ${showDone ? "rotate-180" : ""}`}
                    />
                  </button>
                ) : (
                  <h3 className="text-[14px] font-medium text-muted">{GROUP_TITLES[group]}</h3>
                )}
                {isDone && showDone && (
                  <button
                    type="button"
                    onClick={onClearDone}
                    className="text-[13px] text-muted transition-colors hover:text-ink"
                  >
                    Clear
                  </button>
                )}
              </div>

              <AnimatePresence initial={false}>
                {(!isDone || showDone) && (
                  <motion.ul
                    key="list"
                    initial={isDone ? { height: 0, opacity: 0 } : false}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={isDone ? { height: 0, opacity: 0 } : undefined}
                    transition={{ duration: 0.35, ease: EASE }}
                    className={`relative -mx-4 mt-1 px-4 ${isDone ? "overflow-hidden" : ""}`}
                  >
                    <AnimatePresence initial={false} mode="popLayout">
                      {items.map((task) => (
                        <TaskRow
                          key={task.id}
                          task={task}
                          now={clock}
                          activeTag={activeTag}
                          onToggle={() => onToggle(task)}
                          onRemove={() => onRemove(task)}
                          onOpen={() => onOpen(task.id)}
                          onTag={onTag}
                          writeIn={fresh.indexOf(task.id)}
                        />
                      ))}
                    </AnimatePresence>
                  </motion.ul>
                )}
              </AnimatePresence>
            </motion.section>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
