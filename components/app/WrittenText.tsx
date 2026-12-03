"use client";

import { motion } from "framer-motion";
import { Fragment } from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Text that writes itself in word by word. Words that were already there keep
 * their key, so while someone is still speaking only the new words animate.
 */
export function WrittenText({
  text,
  delay = 0,
  slow = false,
}: {
  text: string;
  /** Seconds to wait before the first word. */
  delay?: number;
  /** A calmer pace, for a task that was just saved. Live speech uses the quick one. */
  slow?: boolean;
}) {
  const step = slow ? 0.07 : 0.03;
  const cap = slow ? 0.6 : 0.12;
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((word, i) => (
        <Fragment key={`${i}-${word}`}>
          <motion.span
            className="inline-block"
            initial={{ opacity: 0, y: 5, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.34, delay: delay + Math.min(i * step, cap), ease: EASE }}
          >
            {word}
          </motion.span>{" "}
        </Fragment>
      ))}
    </>
  );
}
