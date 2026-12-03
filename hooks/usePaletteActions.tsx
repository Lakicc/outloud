"use client";

import { useMemo } from "react";
import type { PaletteAction } from "@/components/app/CommandPalette";
import {
  BellIcon,
  CalendarIcon,
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  HashIcon,
  ListIcon,
  MicIcon,
  MoonIcon,
  PlusIcon,
  ShareIcon,
  TrashIcon,
  UploadIcon,
} from "@/components/Icons";
import { setPref, usePrefs } from "@/lib/prefs";
import type { Task } from "@/lib/types";

interface Options {
  tasks: Task[];
  showDone: boolean;
  filterTag: string | null;
  focusInput: () => void;
  toggleMic: () => void;
  toggleDone: () => void;
  clearCompleted: () => void;
  filterBy: (tag: string | null) => void;
  share: () => void;
  toggleReminders: () => Promise<void>;
  exportBackup: () => void;
  pickImportFile: () => void;
}

/** What the command bar offers, given what is on screen. */
export function usePaletteActions({
  tasks,
  showDone,
  filterTag,
  focusInput,
  toggleMic,
  toggleDone,
  clearCompleted,
  filterBy,
  share,
  toggleReminders,
  exportBackup,
  pickImportFile,
}: Options): PaletteAction[] {
  const prefs = usePrefs();
  const hasDone = tasks.some((t) => t.done);

  /** Most used first. */
  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tasks) for (const tag of t.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
  }, [tasks]);

  return useMemo<PaletteAction[]>(() => {
    const completedActions: PaletteAction[] = hasDone
      ? [
          {
            id: "completed",
            label: showDone ? "Hide completed" : "Show completed",
            icon: <CheckIcon className="size-[18px]" />,
            run: toggleDone,
          },
          {
            id: "clear-done",
            label: "Clear completed",
            icon: <TrashIcon className="size-[18px]" />,
            run: clearCompleted,
          },
        ]
      : [];
    const filterActions: PaletteAction[] = filterTag
      ? [
          {
            id: "clear-filter",
            label: `Clear filter #${filterTag}`,
            icon: <CloseIcon className="size-[18px]" />,
            run: () => filterBy(null),
          },
        ]
      : [];
    const tagActions = allTags.slice(0, 6).map<PaletteAction>((tag) => ({
      id: `tag-${tag}`,
      label: `Filter by #${tag}`,
      icon: <HashIcon className="size-[18px]" />,
      run: () => filterBy(tag),
    }));
    return [
      {
        id: "new",
        label: "New task",
        hint: "N",
        icon: <PlusIcon className="size-[18px]" />,
        run: focusInput,
      },
      {
        id: "voice",
        label: "Start voice input",
        hint: "M",
        icon: <MicIcon className="size-[18px]" />,
        run: toggleMic,
      },
      {
        id: "theme",
        label: "Toggle light / dark theme",
        icon: <MoonIcon className="size-[18px]" />,
        // "system" may already be dark, so flip whatever is actually showing.
        run: () => setPref("theme", document.documentElement.dataset.appTheme === "dark" ? "light" : "dark"),
      },
      {
        id: "reminders",
        label: prefs.reminders ? "Turn reminders off" : "Turn reminders on",
        icon: <BellIcon className="size-[18px]" />,
        run: () => void toggleReminders(),
      },
      {
        id: "multi",
        label: prefs.multi ? "Turn off splitting into several tasks" : "Split one sentence into several tasks",
        icon: <ListIcon className="size-[18px]" />,
        run: () => setPref("multi", !prefs.multi),
      },
      {
        id: "share",
        label: "Share or print a list",
        icon: <ShareIcon className="size-[18px]" />,
        run: share,
      },
      {
        id: "today-view",
        label: prefs.view === "today" ? "Show all tasks" : "Show only today",
        icon: <CalendarIcon className="size-[18px]" />,
        run: () => setPref("view", prefs.view === "today" ? "all" : "today"),
      },
      {
        id: "export",
        label: "Export backup (JSON)",
        icon: <DownloadIcon className="size-[18px]" />,
        run: exportBackup,
      },
      {
        id: "import",
        label: "Import backup",
        icon: <UploadIcon className="size-[18px]" />,
        run: pickImportFile,
      },
      ...completedActions,
      ...filterActions,
      ...tagActions,
    ];
  }, [
    prefs.reminders,
    prefs.multi,
    prefs.view,
    hasDone,
    showDone,
    filterTag,
    allTags,
    focusInput,
    toggleMic,
    toggleDone,
    clearCompleted,
    filterBy,
    share,
    toggleReminders,
    exportBackup,
    pickImportFile,
  ]);
}
