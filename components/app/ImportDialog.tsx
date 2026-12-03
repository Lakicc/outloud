"use client";

import { Modal } from "./Modal";

export function ImportDialog({
  count,
  skipped,
  existing,
  onMerge,
  onReplace,
  onClose,
}: {
  count: number;
  skipped: number;
  existing: number;
  onMerge: () => void;
  onReplace: () => void;
  onClose: () => void;
}) {
  return (
    <Modal label="Import tasks" onClose={onClose} className="max-w-[420px]">
      <div className="p-6">
        <h2 className="text-[20px] font-semibold tracking-tight">Import {count} {count === 1 ? "task" : "tasks"}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          You have {existing} {existing === 1 ? "task" : "tasks"} now.
          {skipped > 0 && ` ${skipped} ${skipped === 1 ? "entry was" : "entries were"} skipped because they were invalid.`}
        </p>

        <div className="mt-6 grid gap-2">
          <button
            type="button"
            autoFocus
            onClick={onMerge}
            className="rounded-2xl bg-brand px-4 py-3 text-left text-white transition-[background-color,transform] duration-200 hover:bg-brand-deep active:scale-[0.99]"
          >
            <span className="block text-[15px] font-semibold">Merge</span>
            <span className="block text-[13px] text-white/80">Keep what you have and add the new tasks.</span>
          </button>
          <button
            type="button"
            onClick={onReplace}
            className="rounded-2xl bg-surface px-4 py-3 text-left ring-1 ring-edge transition-[background-color,transform] duration-200 hover:bg-hover active:scale-[0.99]"
          >
            <span className="block text-[15px] font-semibold">Replace everything</span>
            <span className="block text-[13px] text-muted">Your current list is swapped for the file. You can undo this.</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 h-10 w-full rounded-full text-[14px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          Cancel
        </button>
      </div>
    </Modal>
  );
}
