"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/Logo";

const LINKS = [
  { id: "top", label: "Home" },
  { id: "how", label: "How it works" },
  { id: "try", label: "Try it" },
  { id: "privacy", label: "Privacy" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("top");

  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 24);
      const line = window.innerHeight * 0.35;
      let current = "top";
      for (const link of LINKS) {
        const el = document.getElementById(link.id);
        if (el && el.getBoundingClientRect().top <= line) current = link.id;
      }
      setActive(current);
    };
    const frame = requestAnimationFrame(update);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:px-4">
      <motion.div
        initial={{ y: -28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className={`pointer-events-auto relative flex w-full items-center justify-between rounded-full transition-[max-width,background-color,box-shadow,padding,backdrop-filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled
            ? "max-w-[900px] bg-white/70 py-2 pl-5 pr-2 shadow-[0_1px_2px_rgba(16,18,40,0.05),0_16px_40px_-16px_rgba(30,50,120,0.28)] ring-1 ring-black/[0.06] backdrop-blur-xl"
            : "max-w-[1400px] bg-white/0 px-5 py-5 ring-1 ring-transparent sm:px-8"
        }`}
      >
        <Link href="/" aria-label="Outloud home" className="text-[20px] text-ink">
          <Wordmark />
        </Link>

        <nav
          aria-label="Primary"
          className={`absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-full p-1.5 transition-[background-color,box-shadow] duration-500 md:flex ${
            scrolled
              ? "bg-transparent"
              : "bg-white/60 shadow-[0_1px_2px_rgba(16,40,100,0.06)] ring-1 ring-white/70 backdrop-blur-md"
          }`}
        >
          {LINKS.map((l) => {
            const isActive = active === l.id;
            return (
              <a
                key={l.id}
                href={`#${l.id}`}
                aria-current={isActive ? "true" : undefined}
                className={`relative rounded-full px-5 py-2 text-[14px] font-medium transition-colors duration-300 ${
                  isActive ? "text-ink" : "text-ink/60 hover:text-ink"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-active"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className={`absolute inset-0 rounded-full ${
                      scrolled
                        ? "bg-ink/[0.07]"
                        : "bg-white shadow-[0_1px_2px_rgba(16,40,100,0.08)]"
                    }`}
                  />
                )}
                <span className="relative">{l.label}</span>
              </a>
            );
          })}
        </nav>

        <Link
          href="/app"
          className="inline-flex h-10 items-center rounded-full bg-brand px-5 text-[14px] font-medium text-white transition-[background-color,transform] duration-200 hover:bg-brand-deep active:scale-[0.97]"
        >
          Open app
        </Link>
      </motion.div>
    </header>
  );
}
