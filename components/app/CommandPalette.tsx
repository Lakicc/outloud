"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SearchIcon } from "@/components/Icons";
import type { Task } from "@/lib/types";
import { Modal } from "./Modal";

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  run: () => void;
}

type Item =
  | { kind: "action"; key: string; action: PaletteAction }
  | { kind: "task"; key: string; task: Task };

export function CommandPalette({
  tasks,
  actions,
  onPickTask,
  onClose,
}: {
  tasks: Task[];
  actions: PaletteAction[];
  onPickTask: (task: Task) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const matchedActions = actions.filter((a) => !q || a.label.toLowerCase().includes(q));
    const matchedTasks = tasks
      .filter((t) => !q || t.title.toLowerCase().includes(q) || t.tags.some((tag) => tag.includes(q.replace(/^#/, ""))))
      .slice(0, q ? 8 : 4);
    return [
      ...matchedActions.map<Item>((action) => ({ kind: "action", key: `a-${action.id}`, action })),
      ...matchedTasks.map<Item>((task) => ({ kind: "task", key: `t-${task.id}`, task })),
    ];
  }, [query, actions, tasks]);

  const active = Math.min(index, Math.max(items.length - 1, 0));

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    // Let the dialog unmount first so focus changes made by the action stick.
    window.setTimeout(() => (item.kind === "action" ? item.action.run() : onPickTask(item.task)), 0);
  };

  return (
    <Modal label="Command palette" onClose={onClose} align="top" className="max-w-[560px] overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line px-5">
        <SearchIcon className="size-[18px] shrink-0 text-muted" />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setIndex((i) => Math.min(i + 1, items.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setIndex((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(items[active]);
            }
          }}
          placeholder="Search tasks or type a command"
          aria-label="Search tasks or type a command"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          className="h-14 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted"
        />
        <kbd className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-[11px] text-muted ring-1 ring-edge">Esc</kbd>
      </div>

      <ul id="palette-list" ref={list} role="listbox" className="max-h-[360px] overflow-y-auto p-2">
        {items.length === 0 && <li className="px-3 py-8 text-center text-[14px] text-muted">Nothing matches “{query}”.</li>}
        {items.map((item, i) => (
          <li
            key={item.key}
            data-index={i}
            role="option"
            aria-selected={i === active}
            onMouseMove={() => setIndex(i)}
            onClick={() => choose(item)}
            className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-colors duration-100 ${
              i === active ? "bg-brand-tint" : ""
            }`}
          >
            {item.kind === "action" ? (
              <>
                <span className="grid size-6 shrink-0 place-items-center text-muted">{item.action.icon}</span>
                <span className="min-w-0 flex-1 truncate">{item.action.label}</span>
                {item.action.hint && <span className="shrink-0 text-[12.5px] text-muted">{item.action.hint}</span>}
              </>
            ) : (
              <>
                <span className="grid size-6 shrink-0 place-items-center">
                  <span className="size-3.5 rounded-full border-2 border-brand/45" />
                </span>
                <span className={`min-w-0 flex-1 truncate ${item.task.done ? "text-muted line-through" : ""}`}>
                  {item.task.title}
                </span>
                <span className="shrink-0 text-[12.5px] text-muted">Open task</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
