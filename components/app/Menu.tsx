"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BellIcon, DotsIcon, DownloadIcon, ShareIcon, TrashIcon, UploadIcon } from "@/components/Icons";
import type { ReminderPermission } from "@/lib/reminders";
import { setPref, usePrefs, type Theme } from "@/lib/prefs";

function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors duration-300 ${
        checked ? "bg-brand" : "bg-faint/50"
      }`}
    >
      <span
        className={`absolute left-[3px] top-[3px] size-4 rounded-full bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          checked ? "translate-x-4" : "translate-x-0"
        }`}
      />
    </button>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-4 px-3 py-2.5">{children}</div>;
}

function Action({
  icon,
  children,
  onClick,
  disabled,
}: {
  icon: ReactNode;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span className="text-muted">{icon}</span>
      {children}
    </button>
  );
}

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function Menu({
  permission,
  hasDone,
  onToggleReminders,
  onExport,
  onImportFile,
  onClearDone,
  onShare,
  pushOffered,
  onTogglePush,
  voiceChoice,
}: {
  permission: ReminderPermission;
  hasDone: boolean;
  onShare: () => void;
  /** Background reminders need a server; only offered when one is configured. */
  pushOffered: boolean;
  onTogglePush: () => void;
  /** Both the browser's voice input and the on-device model are available. */
  voiceChoice: boolean;
  onToggleReminders: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onClearDone: () => void;
}) {
  const prefs = usePrefs();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const reminderNote =
    permission === "unsupported"
      ? "Not supported in this browser."
      : permission === "denied"
        ? "Notifications are blocked. Reminders show inside the app."
        : permission === "granted"
          ? "Notifies you when a task is due while Outloud is open."
          : "You'll be asked to allow notifications.";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Menu"
        aria-expanded={open}
        aria-haspopup="menu"
        className={`grid size-9 place-items-center rounded-full transition-colors hover:bg-hover hover:text-ink ${
          open ? "bg-hover text-ink" : "text-ink/60"
        }`}
      >
        <DotsIcon className="size-5" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.15 } }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "top right" }}
            className="absolute right-0 top-11 z-40 w-[300px] rounded-[22px] bg-card p-2 text-ink shadow-[0_24px_60px_-18px_rgba(10,15,40,0.4)] ring-1 ring-edge"
          >
            <Row>
              <div className="flex min-w-0 items-start gap-3">
                <BellIcon className="mt-0.5 size-[18px] shrink-0 text-muted" />
                <div className="min-w-0">
                  <p className="text-[14px] font-medium">Reminders</p>
                  <p className="text-[12.5px] leading-snug text-muted">{reminderNote}</p>
                </div>
              </div>
              <Switch
                checked={prefs.reminders}
                onChange={onToggleReminders}
                label="Reminders"
              />
            </Row>

            {pushOffered && (
              <Row>
                <div className="flex min-w-0 items-start gap-3">
                  <BellIcon className="mt-0.5 size-[18px] shrink-0 text-muted" />
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium">Background reminders</p>
                    <p className="text-[12.5px] leading-snug text-muted">
                      Notifies this device even when Outloud is closed.
                    </p>
                  </div>
                </div>
                <Switch checked={prefs.push} onChange={onTogglePush} label="Background reminders" />
              </Row>
            )}

            <Row>
              <div className="min-w-0">
                <p className="text-[14px] font-medium">Split into several tasks</p>
                <p className="text-[12.5px] leading-snug text-muted">One sentence can add more than one.</p>
              </div>
              <Switch checked={prefs.multi} onChange={() => setPref("multi", !prefs.multi)} label="Split into several tasks" />
            </Row>

            <Row>
              <div className="min-w-0">
                <p className="text-[14px] font-medium">Review voice first</p>
                <p className="text-[12.5px] leading-snug text-muted">Shows what was heard before adding.</p>
              </div>
              <Switch
                checked={prefs.reviewVoice}
                onChange={() => setPref("reviewVoice", !prefs.reviewVoice)}
                label="Review voice first"
              />
            </Row>

            {voiceChoice && (
              <Row>
                <div className="min-w-0">
                  <p className="text-[14px] font-medium">On-device voice</p>
                  <p className="text-[12.5px] leading-snug text-muted">
                    Use if the mic hears nothing. Downloads about 40 MB once.
                  </p>
                </div>
                <Switch
                  checked={prefs.voiceEngine === "device"}
                  onChange={() => setPref("voiceEngine", prefs.voiceEngine === "device" ? "browser" : "device")}
                  label="On-device voice"
                />
              </Row>
            )}

            <div className="px-3 pb-1 pt-2">
              <p className="mb-1.5 text-[12.5px] font-medium text-muted">Appearance</p>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface p-1 ring-1 ring-edge">
                {THEMES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={prefs.theme === t.value}
                    onClick={() => setPref("theme", t.value)}
                    className={`h-8 rounded-lg text-[13px] font-medium transition-[background-color,color,box-shadow] duration-200 ${
                      prefs.theme === t.value
                        ? "bg-card text-ink shadow-[0_1px_2px_rgba(16,18,40,0.12)]"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="my-2 h-px bg-line" />

            <Action
              icon={<ShareIcon className="size-[18px]" />}
              onClick={() => {
                onShare();
                setOpen(false);
              }}
            >
              Share or print a list
            </Action>
            <Action
              icon={<DownloadIcon className="size-[18px]" />}
              onClick={() => {
                onExport();
                setOpen(false);
              }}
            >
              Export backup (JSON)
            </Action>
            <Action icon={<UploadIcon className="size-[18px]" />} onClick={() => file.current?.click()}>
              Import backup
            </Action>
            <Action
              icon={<TrashIcon className="size-[18px]" />}
              disabled={!hasDone}
              onClick={() => {
                onClearDone();
                setOpen(false);
              }}
            >
              Clear completed
            </Action>

            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) {
                  setOpen(false);
                  onImportFile(f);
                }
              }}
            />

            <p className="px-3 pb-2 pt-1 text-[12px] text-muted">
              Press{" "}
              <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] ring-1 ring-edge">Ctrl K</kbd>{" "}
              for commands.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
