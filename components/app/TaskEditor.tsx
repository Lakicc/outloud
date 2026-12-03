"use client";

import { useState, type FormEvent } from "react";
import { keyToRepeat, parseTags, PRIORITIES, repeatOptions, repeatToKey, type RepeatKey } from "@/lib/editing";
import type { Priority, Task } from "@/lib/types";
import { Modal } from "./Modal";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toDateInput(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toTimeInput(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const fieldClass =
  "h-11 w-full rounded-xl bg-surface px-3.5 text-[15px] text-ink outline-none ring-1 ring-edge transition-shadow placeholder:text-muted focus:ring-2 focus:ring-brand/60";

export function TaskEditor({
  task,
  onClose,
  onSave,
  onDelete,
}: {
  task: Task;
  onClose: () => void;
  onSave: (patch: Partial<Omit<Task, "id">>) => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? "");
  const [date, setDate] = useState(task.due != null ? toDateInput(task.due) : "");
  const [time, setTime] = useState(task.hasTime && task.due != null ? toTimeInput(task.due) : "");
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [repeatKey, setRepeatKey] = useState<RepeatKey>(repeatToKey(task.repeat));
  const [tags, setTags] = useState(task.tags.map((t) => `#${t}`).join(" "));

  const canSave = title.trim().length > 0;

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!canSave) return;

    // A repeating task needs a date: fall back to today.
    let dateText = date;
    if (!dateText && repeatKey !== "none") dateText = toDateInput(Date.now());

    const due = dateText ? new Date(`${dateText}T${time || "00:00"}`).getTime() : null;
    const hasTime = due !== null && time !== "";
    const repeat = due !== null ? keyToRepeat(repeatKey, new Date(due), task.repeat) : null;

    onSave({
      title: title.trim(),
      notes: notes.trim() || undefined,
      due,
      hasTime,
      priority,
      tags: parseTags(tags),
      repeat,
      // A changed time should be able to fire its own reminder.
      ...(due !== task.due ? { remindedFor: undefined } : {}),
    });
  };

  return (
    <Modal label="Edit task" onClose={onClose}>
      <form
        onSubmit={submit}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
        }}
        className="p-6"
      >
        <h2 className="text-[20px] font-semibold tracking-tight">Edit task</h2>

        <label className="mt-5 block text-[13px] font-medium text-muted" htmlFor="edit-title">
          Title
        </label>
        <input
          id="edit-title"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          className={`${fieldClass} mt-1.5`}
        />

        <label className="mt-4 block text-[13px] font-medium text-muted" htmlFor="edit-notes">
          Description
        </label>
        <textarea
          id="edit-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Add details, a link, a brand name…"
          className="mt-1.5 w-full resize-none rounded-xl bg-surface px-3.5 py-2.5 text-[15px] leading-relaxed text-ink outline-none ring-1 ring-edge transition-shadow placeholder:text-muted focus:ring-2 focus:ring-brand/60"
        />

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-medium text-muted" htmlFor="edit-date">
              Date
            </label>
            <input
              id="edit-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (!e.target.value) setTime("");
              }}
              className={`${fieldClass} mt-1.5`}
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-muted" htmlFor="edit-time">
              Time
            </label>
            <input
              id="edit-time"
              type="time"
              value={time}
              disabled={!date}
              onChange={(e) => setTime(e.target.value)}
              className={`${fieldClass} mt-1.5 disabled:opacity-50`}
            />
          </div>
        </div>
        {(date || time) && (
          <button
            type="button"
            onClick={() => {
              setDate("");
              setTime("");
              setRepeatKey("none");
            }}
            className="mt-2 text-[13px] text-muted underline-offset-2 transition-colors hover:text-ink hover:underline"
          >
            Clear date
          </button>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-medium text-muted" htmlFor="edit-repeat">
              Repeat
            </label>
            <select
              id="edit-repeat"
              value={repeatKey}
              onChange={(e) => setRepeatKey(e.target.value as RepeatKey)}
              className={`${fieldClass} mt-1.5 appearance-none`}
            >
              {repeatOptions(task.repeat).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-medium text-muted" htmlFor="edit-tags">
              Tags
            </label>
            <input
              id="edit-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="#work #home"
              className={`${fieldClass} mt-1.5`}
            />
          </div>
        </div>

        <fieldset className="mt-4">
          <legend className="text-[13px] font-medium text-muted">Priority</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-surface p-1 ring-1 ring-edge">
            {PRIORITIES.map((p) => (
              <button
                key={p.value}
                type="button"
                aria-pressed={priority === p.value}
                onClick={() => setPriority(p.value)}
                className={`h-9 rounded-lg text-[14px] font-medium transition-[background-color,color,box-shadow] duration-200 ${
                  priority === p.value
                    ? "bg-card text-ink shadow-[0_1px_2px_rgba(16,18,40,0.12)]"
                    : "text-muted hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-7 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onDelete}
            className="h-10 rounded-full px-4 text-[14px] font-medium text-alert transition-colors hover:bg-hover"
          >
            Delete
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-full px-4 text-[14px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSave}
              className="h-10 rounded-full bg-brand px-5 text-[14px] font-medium text-white transition-[background-color,transform,opacity] duration-200 hover:bg-brand-deep active:scale-[0.97] disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
