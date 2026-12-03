"use client";

import { motion } from "framer-motion";
import { setPref, type Prefs } from "@/lib/prefs";

/** All tasks, or only what is overdue and due today. */
export function ViewSwitch({ value }: { value: Prefs["view"] }) {
  return (
    <div role="group" aria-label="Which tasks to show" className="relative flex rounded-full bg-hover p-0.5 text-[13px] font-medium">
      {(["all", "today"] as const).map((view) => (
        <button
          key={view}
          type="button"
          onClick={() => setPref("view", view)}
          aria-pressed={value === view}
          className="relative rounded-full px-3 py-1 transition-colors duration-200"
        >
          {value === view && (
            <motion.span
              layoutId="view-pill"
              className="absolute inset-0 rounded-full bg-card shadow-[0_1px_2px_rgba(16,18,40,0.1)] ring-1 ring-edge"
              transition={{ type: "spring", stiffness: 480, damping: 36 }}
            />
          )}
          <span className={`relative ${value === view ? "text-ink" : "text-muted"}`}>
            {view === "all" ? "All" : "Today"}
          </span>
        </button>
      ))}
    </div>
  );
}
