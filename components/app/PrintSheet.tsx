"use client";

import { createPortal } from "react-dom";
import { dueLabel } from "@/lib/format";
import { describeRepeat } from "@/lib/recur";
import type { Task } from "@/lib/types";

/** A plain black-and-white page, only visible when printing. */
export function PrintSheet({ tasks, heading, now }: { tasks: Task[]; heading: string; now: number }) {
  const date = new Date(now).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return createPortal(
    <div className="print-sheet font-sans text-[#111]" style={{ padding: "8mm 4mm" }}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666]">Outloud</p>
      <h1 className="mt-1 text-[26px] font-semibold leading-tight">{heading}</h1>
      <p className="mt-1 text-[13px] text-[#555]">{date}</p>

      <ul className="mt-6">
        {tasks.map((task) => {
          const due = dueLabel(task, now);
          return (
            <li key={task.id} className="break-inside-avoid border-b border-[#ddd] py-2.5">
              <div className="flex items-start gap-3">
                <span className="mt-[3px] size-[14px] shrink-0 rounded-[3px] border-[1.5px] border-[#111]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold leading-snug">{task.title}</p>
                  {task.notes && <p className="mt-0.5 text-[12.5px] leading-snug text-[#555]">{task.notes}</p>}
                  {task.subtasks && task.subtasks.length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {task.subtasks.map((sub) => (
                        <li key={sub.id} className="flex items-center gap-2 text-[13px]">
                          <span className="size-[11px] shrink-0 rounded-[2px] border-[1.25px] border-[#111]" />
                          {sub.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <p className="shrink-0 text-right text-[12.5px] text-[#555]">
                  {due}
                  {task.repeat && <span className="block">{describeRepeat(task.repeat)}</span>}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>,
    document.body,
  );
}
