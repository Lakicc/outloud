"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ToastState } from "@/hooks/useToast";

const EASE = [0.22, 1, 0.36, 1] as const;

/** The pill at the bottom of the screen: what just happened, and a way back. */
export function Toast({ toast, onDismiss }: { toast: ToastState | null; onDismiss: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, transition: { duration: 0.2 } }}
            transition={{ duration: 0.4, ease: EASE }}
            className="pointer-events-auto flex max-w-full items-center gap-3 rounded-full bg-toast py-2.5 pl-5 pr-3 text-[14px] text-toast-ink shadow-[0_12px_40px_-10px_rgba(12,13,18,0.5)]"
          >
            <span className="min-w-0 truncate">{toast.message}</span>
            <span className="flex shrink-0 items-center gap-1.5">
              {toast.actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => {
                    // Close first: the action may put up a message of its own.
                    onDismiss();
                    action.run();
                  }}
                  className="rounded-full bg-toast-ink/15 px-3 py-1 font-medium transition-colors hover:bg-toast-ink/25"
                >
                  {action.label}
                </button>
              ))}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
