"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Centered dialog with a dimmed backdrop. Closes on Escape and on backdrop click,
 * keeps Tab inside the panel, and returns focus to whatever opened it.
 */
export function Modal({
  label,
  onClose,
  children,
  align = "center",
  className = "max-w-[480px]",
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  align?: "center" | "top";
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = panel.current;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !node) return;
      const focusable = node.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center px-4 ${
        align === "top" ? "items-start pt-[14vh]" : "items-center"
      }`}
    >
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-black/30 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        onClick={onClose}
      />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.18 } }}
        transition={{ duration: 0.4, ease: EASE }}
        className={`relative w-full rounded-[28px] bg-card text-ink shadow-[0_30px_80px_-20px_rgba(10,15,40,0.45)] ring-1 ring-edge ${className}`}
      >
        {children}
      </motion.div>
    </div>
  );
}
