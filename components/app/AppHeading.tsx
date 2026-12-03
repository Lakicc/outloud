"use client";

import { motion } from "framer-motion";
import { Wordmark } from "@/components/Logo";

const EASE = [0.22, 1, 0.36, 1] as const;

/** The wordmark with today's date under it. `now` is null until the page is running. */
export function AppHeading({ now }: { now: number | null }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: EASE }}
      className="text-center"
    >
      <h1 className="text-[clamp(40px,7vw,52px)] leading-none">
        <Wordmark className="text-[1em] [&_svg]:size-[0.82em]" />
      </h1>
      <p className="mt-4 h-5 text-[15px] text-ink/80">
        {now != null &&
          new Date(now).toLocaleDateString([], {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
      </p>
    </motion.div>
  );
}
