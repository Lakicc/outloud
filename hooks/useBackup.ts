"use client";

import { useCallback, useState } from "react";
import type { ShowToast } from "@/hooks/useToast";
import { downloadBackup, parseBackup } from "@/lib/data";
import { mergeTasks, replaceTasks } from "@/lib/tasks-store";
import type { Task } from "@/lib/types";

interface PendingImport {
  tasks: Task[];
  skipped: number;
}

/** Saving the list to a file, and bringing one back. */
export function useBackup(tasks: Task[], showToast: ShowToast) {
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);

  const handleExport = useCallback(() => {
    downloadBackup(tasks);
    showToast(`Saved ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"} to a backup file`);
  }, [tasks, showToast]);

  const handleImportFile = useCallback(
    async (file: File) => {
      const result = parseBackup(await file.text());
      if (!result.ok) {
        showToast(result.error);
        return;
      }
      if (result.tasks.length === 0) {
        showToast("There were no tasks in that file.");
        return;
      }
      setPendingImport({ tasks: result.tasks, skipped: result.skipped });
    },
    [showToast],
  );

  const pickImportFile = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) void handleImportFile(file);
    };
    input.click();
  }, [handleImportFile]);

  const mergeImport = () => {
    if (!pendingImport) return;
    const { previous, added } = mergeTasks(pendingImport.tasks);
    setPendingImport(null);
    showToast(`Imported ${added} new ${added === 1 ? "task" : "tasks"}`, [
      { label: "Undo", run: () => replaceTasks(previous) },
    ]);
  };

  const replaceWithImport = () => {
    if (!pendingImport) return;
    const previous = replaceTasks(pendingImport.tasks);
    const count = pendingImport.tasks.length;
    setPendingImport(null);
    showToast(`Replaced your list with ${count} ${count === 1 ? "task" : "tasks"}`, [
      { label: "Undo", run: () => replaceTasks(previous) },
    ]);
  };

  return {
    pendingImport,
    exportBackup: handleExport,
    importFile: handleImportFile,
    pickImportFile,
    mergeImport,
    replaceWithImport,
    cancelImport: () => setPendingImport(null),
  };
}
