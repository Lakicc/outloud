"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { GridIcon, SearchIcon } from "@/components/Icons";
import { useBackup } from "@/hooks/useBackup";
import { useCapture } from "@/hooks/useCapture";
import { useHydrated, useNow } from "@/hooks/useClient";
import { usePaletteActions } from "@/hooks/usePaletteActions";
import { useReminderSettings } from "@/hooks/useReminderSettings";
import { useShortcuts } from "@/hooks/useShortcuts";
import { useTaskActions } from "@/hooks/useTaskActions";
import { useToast } from "@/hooks/useToast";
import { setPref, usePrefs } from "@/lib/prefs";
import { VAPID_PUBLIC_KEY } from "@/lib/push-client";
import { updateTask, useTasks } from "@/lib/tasks-store";
import { AppHeading } from "./AppHeading";
import { AppWash } from "./AppWash";
import { CommandPalette } from "./CommandPalette";
import { Composer } from "./Composer";
import { ImportDialog } from "./ImportDialog";
import { Menu } from "./Menu";
import { ParsePreview } from "./ParsePreview";
import { ReviewCard } from "./ReviewCard";
import { ShareDialog } from "./ShareDialog";
import { TaskDetail } from "./TaskDetail";
import { TaskEditor } from "./TaskEditor";
import { TaskList } from "./TaskList";
import { Toast } from "./Toast";
import { VoiceLog } from "./VoiceLog";

const EASE = [0.22, 1, 0.36, 1] as const;

const ICON_BUTTON =
  "grid size-9 place-items-center rounded-full text-ink/60 transition-colors hover:bg-hover hover:text-ink";

/** The task screen: connects the input, the list and the dialogs. */
export default function TaskApp() {
  const tasks = useTasks();
  const prefs = usePrefs();
  const hydrated = useHydrated();
  const now = useNow();
  const clock = now ?? 0;

  const [showDone, setShowDone] = useState(false);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const focusInput = useCallback(() => inputRef.current?.focus(), []);
  const togglePalette = useCallback(() => setPaletteOpen((open) => !open), []);
  const toggleDone = useCallback(() => setShowDone((shown) => !shown), []);
  const share = useCallback(() => setShareOpen(true), []);

  const { toast, showToast, dismissToast } = useToast();
  const capture = useCapture(showToast, inputRef);
  const { voice, display, handleMic } = capture;
  const actions = useTaskActions(tasks, showToast);
  const reminders = useReminderSettings({ tasks, showToast, toggle: actions.toggle, snooze: actions.snooze });
  const backup = useBackup(tasks, showToast);

  useShortcuts({
    togglePalette,
    toggleMic: handleMic,
    focusInput,
    reviewing: capture.review !== null,
    cancelReview: capture.cancelReview,
  });

  const commands = usePaletteActions({
    tasks,
    showDone,
    filterTag,
    focusInput,
    toggleMic: handleMic,
    toggleDone,
    clearCompleted: actions.clearCompleted,
    filterBy: setFilterTag,
    share,
    toggleReminders: reminders.toggleReminders,
    exportBackup: backup.exportBackup,
    pickImportFile: backup.pickImportFile,
  });

  // Offline support and installability (production only, so dev reloads stay predictable).
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const editing = editingId ? (tasks.find((t) => t.id === editingId) ?? null) : null;
  const viewing = viewingId ? (tasks.find((t) => t.id === viewingId) ?? null) : null;

  const switchToDeviceVoice = () => {
    setPref("voiceEngine", "device");
    showToast("On-device voice is on. Tap the mic and speak.", [], 6000);
  };

  return (
    <main className="app-root relative min-h-screen overflow-hidden bg-surface text-ink">
      <AppWash />

      {/* Top bar */}
      <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-end gap-1 px-5 py-4">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-label="Search and commands"
          title="Search and commands (Ctrl K)"
          className={ICON_BUTTON}
        >
          <SearchIcon className="size-[18px]" />
        </button>
        <Link href="/" aria-label="Back to home" className={ICON_BUTTON}>
          <GridIcon className="size-5" />
        </Link>
        <Menu
          permission={reminders.permission}
          hasDone={tasks.some((t) => t.done)}
          onToggleReminders={() => void reminders.toggleReminders()}
          onExport={backup.exportBackup}
          onImportFile={(file) => void backup.importFile(file)}
          onClearDone={actions.clearCompleted}
          onShare={share}
          pushOffered={VAPID_PUBLIC_KEY !== ""}
          onTogglePush={() => void reminders.togglePush()}
          voiceChoice={voice.canChoose}
        />
      </header>

      <div className="relative mx-auto w-full max-w-[580px] px-6 pb-32 pt-[clamp(96px,20vh,176px)]">
        <AppHeading now={now} />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
          className="mt-12"
        >
          <Composer
            value={display}
            onChange={capture.type}
            onSubmit={() => capture.submit(display)}
            onMic={handleMic}
            listening={voice.listening}
            supported={voice.supported || !hydrated}
            status={voice.statusText}
            multi={prefs.multi}
            onToggleMulti={() => setPref("multi", !prefs.multi)}
            inputRef={inputRef}
          />
          <ReviewCard
            review={capture.review}
            onEdit={capture.editReview}
            onCancel={capture.cancelReview}
            onAdd={capture.confirmReview}
          />
          <ParsePreview
            text={display}
            multi={prefs.multi}
            clock={clock}
            flipped={capture.flipped}
            onFlip={capture.toggleFlip}
            error={voice.error}
            onTryDevice={voice.offerDevice ? switchToDeviceVoice : undefined}
            unsupported={hydrated && !voice.supported}
          />
        </motion.div>

        <VoiceLog />

        <div className="hairline mt-4" />

        <TaskList
          tasks={tasks}
          now={now}
          hydrated={hydrated}
          view={prefs.view}
          filterTag={filterTag}
          onFilter={setFilterTag}
          showDone={showDone}
          onToggleDone={toggleDone}
          onClearDone={actions.clearCompleted}
          fresh={capture.fresh}
          onToggle={actions.toggle}
          onRemove={actions.remove}
          onOpen={setViewingId}
        />
      </div>

      {/* Dialogs */}
      <AnimatePresence>
        {viewing && !editing && (
          <TaskDetail
            key={`detail-${viewing.id}`}
            task={viewing}
            now={clock}
            onClose={() => setViewingId(null)}
            onEdit={() => setEditingId(viewing.id)}
            onToggle={() => {
              actions.toggle(viewing);
              setViewingId(null);
            }}
            onSubtasks={(subtasks) => updateTask(viewing.id, { subtasks: subtasks.length ? subtasks : undefined })}
            onSnooze={(at) => {
              actions.snooze(viewing, at);
              setViewingId(null);
            }}
          />
        )}
        {editing && (
          <TaskEditor
            key={`edit-${editing.id}`}
            task={editing}
            // Closing the editor goes back to the task, like a back button.
            onClose={() => setEditingId(null)}
            onSave={(patch) => {
              updateTask(editing.id, patch);
              setEditingId(null);
              setViewingId(editing.id);
            }}
            onDelete={() => {
              actions.remove(editing);
              setEditingId(null);
              setViewingId(null);
            }}
          />
        )}
        {paletteOpen && (
          <CommandPalette
            key="palette"
            tasks={tasks}
            actions={commands}
            onPickTask={(task) => setViewingId(task.id)}
            onClose={() => setPaletteOpen(false)}
          />
        )}
        {shareOpen && (
          <ShareDialog key="share" tasks={tasks} now={clock} initialTag={filterTag} onClose={() => setShareOpen(false)} />
        )}
        {backup.pendingImport && (
          <ImportDialog
            key="import"
            count={backup.pendingImport.tasks.length}
            skipped={backup.pendingImport.skipped}
            existing={tasks.length}
            onClose={backup.cancelImport}
            onMerge={backup.mergeImport}
            onReplace={backup.replaceWithImport}
          />
        )}
      </AnimatePresence>

      <Toast toast={toast} onDismiss={dismissToast} />
    </main>
  );
}
