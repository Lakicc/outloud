"use client";

import { AnimatePresence, motion } from "framer-motion";
import { MicIcon } from "@/components/Icons";
import { REVIEW_MS } from "@/hooks/useCapture";

const EASE = [0.22, 1, 0.36, 1] as const;

/** What was heard, held for a moment so it can be edited or dropped before it is added. */
export function ReviewCard({
  review,
  onEdit,
  onCancel,
  onAdd,
}: {
  review: { id: number; text: string } | null;
  onEdit: () => void;
  onCancel: () => void;
  onAdd: () => void;
}) {
  return (
    <AnimatePresence initial={false}>
      {review && (
        <motion.div
          key={review.id}
          role="status"
          initial={{ opacity: 0, y: -6, height: 0 }}
          animate={{ opacity: 1, y: 0, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="mt-3 overflow-hidden rounded-2xl bg-card ring-1 ring-edge"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
            <MicIcon className="size-4 shrink-0 text-brand" />
            <p className="min-w-0 flex-1 text-[14px]">
              <span className="text-muted">Heard </span>“{review.text}”
            </p>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onEdit}
                className="h-8 rounded-full px-3 text-[13px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="h-8 rounded-full px-3 text-[13px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onAdd}
                className="h-8 rounded-full bg-brand px-3.5 text-[13px] font-medium text-white transition-[background-color,transform] duration-200 hover:bg-brand-deep active:scale-[0.97]"
              >
                Add now
              </button>
            </div>
          </div>
          <motion.div
            className="h-[2px] origin-left bg-brand"
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: REVIEW_MS / 1000, ease: "linear" }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
