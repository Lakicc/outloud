"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState, type ReactNode } from "react";
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  FlagIcon,
  HashIcon,
  ListIcon,
  NoteIcon,
  PencilIcon,
  PlusIcon,
  RepeatIcon,
} from "@/components/Icons";
import { fullDate, groupOf, relativeDay } from "@/lib/format";
import { newId } from "@/lib/id";
import { describeRepeat } from "@/lib/recur";
import { snoozeOptions } from "@/lib/reminders";
import type { Priority, Subtask, Task } from "@/lib/types";
import { Modal } from "./Modal";

const EASE = [0.22, 1, 0.36, 1] as const;

const PRIORITY: Record<Priority, { label: string; dot: string }> = {
  high: { label: "High", dot: "bg-[#e8694a]" },
  normal: { label: "Normal", dot: "bg-brand" },
  low: { label: "Low", dot: "bg-faint" },
};

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-px grid size-8 shrink-0 place-items-center rounded-full bg-hover text-muted">{icon}</span>
      <div className="min-w-0 flex-1">
        <dt className="text-[12.5px] font-medium text-muted">{label}</dt>
        <dd className="mt-0.5 text-[15px] leading-snug">{children}</dd>
      </div>
    </div>
  );
}

function Checklist({
  items,
  onChange,
}: {
  items: Subtask[];
  onChange: (next: Subtask[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const done = items.filter((i) => i.done).length;

  const add = () => {
    const title = draft.trim();
    if (!title) return;
    onChange([...items, { id: newId(), title, done: false }]);
    setDraft("");
  };

  return (
    <section aria-label="Checklist" className="mt-3 rounded-2xl bg-surface p-4 ring-1 ring-edge">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
          <ListIcon className="size-4" />
          Checklist
        </div>
        {items.length > 0 && (
          <span className="text-[12.5px] tabular-nums text-muted">
            {done} of {items.length}
          </span>
        )}
      </div>

      {items.length > 0 && (
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-hover" aria-hidden="true">
          <motion.div
            className="h-full origin-left rounded-full bg-brand"
            initial={false}
            animate={{ scaleX: done / items.length }}
            transition={{ duration: 0.5, ease: EASE }}
          />
        </div>
      )}

      <ul className="mt-2 -mx-1.5">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.li
              key={item.id}
              layout="position"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="group/item flex items-center gap-3 overflow-hidden rounded-lg px-1.5 hover:bg-hover"
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={item.done}
                aria-label={item.title}
                onClick={() => onChange(items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))}
                className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left"
              >
                <span
                  className={`grid size-[18px] shrink-0 place-items-center rounded-[6px] border-[1.5px] transition-colors duration-300 ${
                    item.done ? "border-brand bg-brand text-white" : "border-faint text-transparent"
                  }`}
                >
                  <motion.svg
                    viewBox="0 0 24 24"
                    className="size-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={3.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <motion.path
                      d="m5 12.5 4.5 4.5L19 7.5"
                      initial={false}
                      animate={{ pathLength: item.done ? 1 : 0 }}
                      transition={{ duration: 0.3, ease: EASE }}
                    />
                  </motion.svg>
                </span>
                <span
                  className={`min-w-0 flex-1 break-words text-[15px] transition-colors duration-300 ${
                    item.done ? "text-muted line-through decoration-1" : ""
                  }`}
                >
                  {item.title}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i.id !== item.id))}
                aria-label={`Remove ${item.title}`}
                className="grid size-7 shrink-0 place-items-center rounded-full text-muted opacity-0 transition-opacity hover:text-ink focus-visible:opacity-100 group-hover/item:opacity-100"
              >
                <CloseIcon className="size-3.5" />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {adding || items.length > 0 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
          className="mt-1.5 flex items-center gap-2"
        >
          <PlusIcon className="size-4 shrink-0 text-muted" />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add an item"
            aria-label="Add a checklist item"
            autoFocus={adding}
            className="h-9 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
          />
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-2 text-[14px] font-medium text-brand-ink underline-offset-2 hover:underline"
        >
          Add a checklist
        </button>
      )}
    </section>
  );
}

/** Read-only view of one task, with the way into the editor. */
export function TaskDetail({
  task,
  now,
  onClose,
  onEdit,
  onToggle,
  onSubtasks,
  onSnooze,
}: {
  task: Task;
  now: number;
  onClose: () => void;
  onEdit: () => void;
  onToggle: () => void;
  onSubtasks: (next: Subtask[]) => void;
  onSnooze: (at: number) => void;
}) {
  const group = groupOf(task, now);
  const status = task.done ? "Completed" : group === "overdue" ? "Overdue" : null;
  const prio = PRIORITY[task.priority];

  return (
    <Modal label={`Task: ${task.title}`} onClose={onClose}>
      <div className="p-6">
        <div className="flex items-start gap-3.5">
          <button
            type="button"
            onClick={onToggle}
            aria-label={task.done ? "Mark as not done" : "Mark as done"}
            className={`mt-1 grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors duration-300 ${
              task.done ? "border-brand bg-brand text-white" : "border-brand/45 text-transparent hover:border-brand hover:bg-brand-tint"
            }`}
          >
            <CheckIcon className="size-3.5" />
          </button>
          <div className="min-w-0 flex-1">
            <h2
              className={`break-words text-[22px] font-semibold leading-tight tracking-tight ${
                task.done ? "text-muted line-through decoration-1" : ""
              }`}
            >
              {task.title}
            </h2>
            {status && (
              <span
                className={`mt-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-[12.5px] font-medium ${
                  status === "Overdue" ? "bg-tile-high text-alert" : "bg-brand-tint text-brand-ink"
                }`}
              >
                {status}
              </span>
            )}
          </div>
        </div>

        {/* Description */}
        <section aria-label="Description" className="mt-5 rounded-2xl bg-surface p-4 ring-1 ring-edge">
          <div className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
            <NoteIcon className="size-4" />
            Description
          </div>
          {task.notes ? (
            <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{task.notes}</p>
          ) : (
            <p className="mt-2 text-[14px] text-muted">
              No description yet.{" "}
              <button
                type="button"
                onClick={onEdit}
                className="font-medium text-brand-ink underline-offset-2 hover:underline"
              >
                Add one
              </button>
            </p>
          )}
        </section>

        <Checklist items={task.subtasks ?? []} onChange={onSubtasks} />

        {/* Details */}
        <dl className="mt-3 divide-y divide-line">
          <Row icon={<CalendarIcon className="size-4" />} label="Date">
            {task.due != null ? (
              <>
                {fullDate(task.due)}
                <span className="ml-2 text-muted">{relativeDay(task.due, now)}</span>
              </>
            ) : (
              <span className="text-muted">No date</span>
            )}
          </Row>
          <Row icon={<ClockIcon className="size-4" />} label="Time">
            {task.due != null && task.hasTime ? (
              new Date(task.due).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
            ) : (
              <span className="text-muted">{task.due != null ? "All day" : "No time"}</span>
            )}
          </Row>
          {task.repeat && (
            <Row icon={<RepeatIcon className="size-4" />} label="Repeats">
              {describeRepeat(task.repeat)}
            </Row>
          )}
          <Row icon={<FlagIcon className="size-4" />} label="Priority">
            <span className="inline-flex items-center gap-2">
              <span className={`size-2 rounded-full ${prio.dot}`} aria-hidden="true" />
              {prio.label}
            </span>
          </Row>
          {task.tags.length > 0 && (
            <Row icon={<HashIcon className="size-4" />} label="Tags">
              <span className="flex flex-wrap gap-1.5">
                {task.tags.map((tag) => (
                  <span key={tag} className="rounded-full bg-hover px-2.5 py-0.5 text-[13px] text-ink/80">
                    #{tag}
                  </span>
                ))}
              </span>
            </Row>
          )}
        </dl>

        {!task.done && now > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="mr-1 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted">
              <ClockIcon className="size-3.5" />
              Snooze until
            </span>
            {snoozeOptions(now).map((option) => (
              <button
                key={option.kind}
                type="button"
                onClick={() => onSnooze(option.at)}
                className="h-8 rounded-full px-3.5 text-[13px] font-medium text-ink/80 ring-1 ring-edge transition-[background-color,transform,color] duration-200 hover:bg-hover hover:text-ink active:scale-[0.97]"
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full px-4 text-[14px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            Close
          </button>
          <button
            type="button"
            autoFocus
            onClick={onEdit}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-5 text-[14px] font-medium text-white transition-[background-color,transform] duration-200 hover:bg-brand-deep active:scale-[0.97]"
          >
            <PencilIcon className="size-4" />
            Edit
          </button>
        </div>
      </div>
    </Modal>
  );
}
