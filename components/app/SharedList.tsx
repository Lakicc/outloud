"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/Icons";
import { Wordmark } from "@/components/Logo";
import { dueLabel } from "@/lib/format";
import { describeRepeat } from "@/lib/recur";
import { decodeShare, payloadFromHash } from "@/lib/share";
import { mergeTasks } from "@/lib/tasks-store";
import type { Task } from "@/lib/types";

const EASE = [0.22, 1, 0.36, 1] as const;

type State =
  | { status: "loading" }
  | { status: "invalid" }
  | { status: "ready"; tasks: Task[]; now: number }
  | { status: "added"; count: number };

/** Opens a list from a share link and lets you keep a copy. */
export function SharedList() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const payload = payloadFromHash(window.location.hash);
      const tasks = payload ? await decodeShare(payload) : null;
      if (cancelled) return;
      setState(tasks ? { status: "ready", tasks, now: Date.now() } : { status: "invalid" });
    };
    void load();
    // Pasting a different link into the same tab only changes the fragment.
    const onHash = () => void load();
    window.addEventListener("hashchange", onHash);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  return (
    <main className="app-root min-h-screen bg-surface px-6 py-16 text-ink">
      <div className="mx-auto w-full max-w-[520px]">
        <Link href="/" className="text-[28px] leading-none" aria-label="Outloud home">
          <Wordmark className="text-[1em] [&_svg]:size-[0.82em]" />
        </Link>

        {state.status === "loading" && <p className="mt-12 text-[15px] text-muted">Opening the list…</p>}

        {state.status === "invalid" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="mt-12">
            <h1 className="text-[24px] font-semibold tracking-tight">This link doesn&apos;t open a list</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">
              It may have been cut off when it was pasted. Ask for it again, or ask for the list as text.
            </p>
            <Link
              href="/app"
              className="mt-6 inline-flex h-10 items-center rounded-full bg-brand px-5 text-[14px] font-medium text-white transition-colors hover:bg-brand-deep"
            >
              Open Outloud
            </Link>
          </motion.div>
        )}

        {state.status === "ready" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="mt-12">
            <h1 className="text-[24px] font-semibold tracking-tight">
              A list of {state.tasks.length} {state.tasks.length === 1 ? "task" : "tasks"}
            </h1>
            <p className="mt-1.5 text-[15px] text-muted">Someone shared this with you. Add it to keep your own copy.</p>

            <ul className="mt-6 divide-y divide-line rounded-[22px] bg-card px-5 ring-1 ring-edge">
              {state.tasks.map((task) => {
                const due = dueLabel(task, state.now);
                return (
                  <li key={task.id} className="py-3.5">
                    <div className="flex items-start gap-3">
                      <span className="mt-[3px] size-[18px] shrink-0 rounded-full border-2 border-brand/45" />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[15.5px] font-semibold leading-snug">{task.title}</p>
                        {task.notes && <p className="mt-0.5 break-words text-[14px] leading-snug text-muted">{task.notes}</p>}
                        {task.subtasks && task.subtasks.length > 0 && (
                          <ul className="mt-2 space-y-1.5">
                            {task.subtasks.map((sub) => (
                              <li key={sub.id} className="flex items-center gap-2.5 text-[14px]">
                                <span className="size-[14px] shrink-0 rounded-[4px] border-[1.5px] border-faint" />
                                {sub.title}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      {(due || task.repeat) && (
                        <p className="shrink-0 text-right text-[13px] text-muted">
                          {due}
                          {task.repeat && <span className="block">{describeRepeat(task.repeat)}</span>}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              onClick={() => {
                const { added } = mergeTasks(state.tasks);
                setState({ status: "added", count: added });
              }}
              className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-200 hover:bg-brand-deep active:scale-[0.97]"
            >
              Add to my Outloud
            </button>
          </motion.div>
        )}

        {state.status === "added" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="mt-12">
            <span className="grid size-10 place-items-center rounded-full bg-brand-tint text-brand-ink">
              <CheckIcon className="size-5" />
            </span>
            <h1 className="mt-4 text-[24px] font-semibold tracking-tight">
              Added {state.count} {state.count === 1 ? "task" : "tasks"}
            </h1>
            <p className="mt-1.5 text-[15px] text-muted">They are in your list now, on this device.</p>
            <Link
              href="/app"
              className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-[15px] font-medium text-white transition-colors hover:bg-brand-deep"
            >
              Open Outloud
            </Link>
          </motion.div>
        )}
      </div>
    </main>
  );
}
