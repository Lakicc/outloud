"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Fragment } from "react";
import { ArrowRightIcon } from "@/components/Icons";
import { DemoWindow } from "./DemoWindow";

/** Stacked blur layers: the further down, the stronger the blur. */
const FADE_LAYERS = [
  { blur: 1, mask: "linear-gradient(to bottom, transparent 0%, #000 15%, #000 30%, transparent 45%)" },
  { blur: 2, mask: "linear-gradient(to bottom, transparent 10%, #000 25%, #000 45%, transparent 60%)" },
  { blur: 4, mask: "linear-gradient(to bottom, transparent 25%, #000 40%, #000 60%, transparent 75%)" },
  { blur: 8, mask: "linear-gradient(to bottom, transparent 40%, #000 55%, #000 75%, transparent 90%)" },
  { blur: 14, mask: "linear-gradient(to bottom, transparent 55%, #000 75%)" },
];

const HEADLINE = ["Say", "it", "out", "loud.", "It’s", "on", "your", "list."];

const CLOUDS = [
  { cls: "left-[-8%] top-[18%] h-[200px] w-[46%]", anim: "drift-a 46s ease-in-out infinite", o: 0.9 },
  { cls: "right-[-10%] top-[8%] h-[240px] w-[50%]", anim: "drift-b 58s ease-in-out infinite", o: 0.85 },
  { cls: "left-[12%] top-[52%] h-[220px] w-[42%]", anim: "drift-b 52s ease-in-out infinite", o: 0.8 },
  { cls: "right-[4%] top-[58%] h-[200px] w-[38%]", anim: "drift-a 64s ease-in-out infinite", o: 0.85 },
];

export function Hero() {
  return (
    <section
      id="top"
      className="relative mx-3 mt-3 overflow-hidden rounded-[28px] sm:mx-4 sm:mt-4"
      style={{
        background:
          "linear-gradient(180deg, #7aaaf6 0%, #9ec2f9 30%, #cfe0fb 62%, #eef4fd 100%)",
      }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {CLOUDS.map((c, i) => (
          <div
            key={i}
            className={`cloud ${c.cls}`}
            style={{ animation: c.anim, opacity: c.o }}
          />
        ))}
      </div>

      <div className="relative px-5 pt-[132px] text-center sm:pt-[148px]">
        <h1 className="mx-auto max-w-[760px] text-[clamp(40px,6.4vw,72px)] font-semibold leading-[1.04] tracking-[-0.04em] text-ink">
          {HEADLINE.map((word, i) => (
            <Fragment key={i}>
              <motion.span
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.1 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="inline-block"
              >
                {word}
              </motion.span>
              {i === 3 ? <br className="hidden sm:block" /> : null}
              {i < HEADLINE.length - 1 ? " " : null}
            </Fragment>
          ))}
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto mt-6 max-w-[520px] text-[17px] leading-relaxed text-ink/70"
        >
          Outloud turns what you say into tasks with dates, priorities and tags.
          Everything stays in your browser.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3"
        >
          <Link
            href="/app"
            className="group inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-200 hover:bg-brand-deep active:scale-[0.97]"
          >
            Try it free
            <ArrowRightIcon className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
          <a
            href="#how"
            className="inline-flex h-12 items-center gap-2.5 rounded-full bg-ink px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-200 hover:bg-black active:scale-[0.97]"
          >
            See how it works
          </a>
        </motion.div>

        <div className="relative mt-16 sm:mt-20">
          <DemoWindow />
        </div>
      </div>

      {/* Progressive blur and fade so the devices dissolve into the page */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[300px]"
      >
        {FADE_LAYERS.map((layer, i) => (
          <div
            key={i}
            className="absolute inset-0"
            style={{
              backdropFilter: `blur(${layer.blur}px)`,
              WebkitBackdropFilter: `blur(${layer.blur}px)`,
              maskImage: layer.mask,
              WebkitMaskImage: layer.mask,
            }}
          />
        ))}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, rgba(238,244,253,0) 0%, rgba(238,244,253,0.55) 50%, #eef4fd 100%)",
          }}
        />
      </div>
    </section>
  );
}
