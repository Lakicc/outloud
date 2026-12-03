"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckIcon, CopyIcon, LinkIcon, PrinterIcon, ShareIcon } from "@/components/Icons";
import { groupOf } from "@/lib/format";
import { LINK_SOFT_LIMIT, encodeShare, shareText, shareUrl } from "@/lib/share";
import type { Task } from "@/lib/types";
import { Modal } from "./Modal";
import { PrintSheet } from "./PrintSheet";

interface Scope {
  id: string;
  label: string;
  heading: string;
  tasks: Task[];
}

function ActionButton({
  icon,
  done,
  children,
  onClick,
  primary,
  disabled,
}: {
  icon: ReactNode;
  done?: boolean;
  children: ReactNode;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[14px] font-medium transition-[background-color,transform,opacity] duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${
        primary ? "bg-brand text-white hover:bg-brand-deep" : "bg-surface text-ink ring-1 ring-edge hover:bg-hover"
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={done ? "done" : "idle"}
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.7 }}
          transition={{ duration: 0.15 }}
          className="grid place-items-center"
        >
          {done ? <CheckIcon className="size-4" /> : icon}
        </motion.span>
      </AnimatePresence>
      {children}
    </button>
  );
}

/** Pick a list, then copy it as a link or as text, or print it. */
export function ShareDialog({
  tasks,
  now,
  initialTag,
  onClose,
}: {
  tasks: Task[];
  now: number;
  initialTag: string | null;
  onClose: () => void;
}) {
  const scopes = useMemo<Scope[]>(() => {
    const open = tasks.filter((t) => !t.done);
    const list: Scope[] = [{ id: "all", label: "Everything open", heading: "To do", tasks: open }];
    const today = open.filter((t) => {
      const g = groupOf(t, now);
      return g === "overdue" || g === "today";
    });
    if (today.length > 0 && today.length !== open.length) list.push({ id: "today", label: "Today", heading: "Today", tasks: today });
    const counts = new Map<string, number>();
    for (const t of open) for (const tag of t.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .forEach(([tag]) =>
        list.push({ id: `tag:${tag}`, label: `#${tag}`, heading: `#${tag}`, tasks: open.filter((t) => t.tags.includes(tag)) }),
      );
    return list;
  }, [tasks, now]);

  const [scopeId, setScopeId] = useState(() => (initialTag ? `tag:${initialTag}` : "all"));
  const scope = scopes.find((s) => s.id === scopeId) ?? scopes[0];
  const text = useMemo(() => shareText(scope.tasks, now, scope.heading), [scope, now]);

  // The link is built asynchronously (compression); keep which scope it belongs to.
  const [built, setBuilt] = useState<{ id: string; url: string } | null>(null);
  const link = built?.id === scope.id ? built.url : null;
  useEffect(() => {
    if (scope.tasks.length === 0) return;
    let cancelled = false;
    void encodeShare(scope.tasks).then((payload) => {
      if (!cancelled) setBuilt({ id: scope.id, url: shareUrl(window.location.origin, payload) });
    });
    return () => {
      cancelled = true;
    };
  }, [scope]);

  const [copied, setCopied] = useState<"link" | "text" | null>(null);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  const copy = async (what: "link" | "text") => {
    const value = what === "link" ? link : text;
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(what);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(null), 1800);
  };

  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const empty = scope.tasks.length === 0;
  const long = link != null && link.length > LINK_SOFT_LIMIT;

  return (
    <Modal label="Share or print a list" onClose={onClose} className="max-w-[540px]">
      <div className="p-6">
        <h2 className="text-[20px] font-semibold tracking-tight">Share or print a list</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
          The link holds the list itself. Nothing is uploaded, and whoever opens it gets their own copy.
        </p>

        <div role="group" aria-label="Which tasks" className="mt-5 flex flex-wrap gap-2">
          {scopes.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === scope.id}
              onClick={() => setScopeId(s.id)}
              className={`h-8 rounded-full px-3.5 text-[13px] font-medium transition-colors duration-200 ${
                s.id === scope.id ? "bg-brand-tint text-brand-ink" : "text-ink/80 ring-1 ring-edge hover:bg-hover"
              }`}
            >
              {s.label}
              <span className="ml-1.5 tabular-nums opacity-60">{s.tasks.length}</span>
            </button>
          ))}
        </div>

        <pre
          aria-label="Preview"
          className="mt-4 max-h-[200px] overflow-auto whitespace-pre-wrap break-words rounded-2xl bg-surface p-4 font-sans text-[13.5px] leading-relaxed ring-1 ring-edge"
        >
          {empty ? "Nothing open to share yet." : text}
        </pre>

        {long && (
          <p className="mt-2 text-[12.5px] text-muted">
            This is a long link. If a chat app cuts it off, send it as text instead.
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <ActionButton primary icon={<LinkIcon className="size-4" />} done={copied === "link"} disabled={empty || !link} onClick={() => void copy("link")}>
            {copied === "link" ? "Link copied" : "Copy link"}
          </ActionButton>
          <ActionButton icon={<CopyIcon className="size-4" />} done={copied === "text"} disabled={empty} onClick={() => void copy("text")}>
            {copied === "text" ? "Text copied" : "Copy as text"}
          </ActionButton>
          <ActionButton icon={<PrinterIcon className="size-4" />} disabled={empty} onClick={() => window.print()}>
            Print
          </ActionButton>
          {canShare && (
            <ActionButton
              icon={<ShareIcon className="size-4" />}
              disabled={empty}
              onClick={() => void navigator.share({ title: scope.heading, text }).catch(() => {})}
            >
              Share…
            </ActionButton>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 h-10 w-full rounded-full text-[14px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          Done
        </button>
      </div>
      {!empty && <PrintSheet tasks={scope.tasks} heading={scope.heading} now={now} />}
    </Modal>
  );
}
