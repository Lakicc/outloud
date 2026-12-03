"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type SVGProps } from "react";
import { CalendarIcon, FlagIcon, MicIcon, PlusIcon } from "@/components/Icons";
import { LogoMark } from "@/components/Logo";
import { useNow } from "@/hooks/useClient";
import { dueLabel, rightLabel, subtitle } from "@/lib/format";
import { parseTask } from "@/lib/parse";
import type { Priority, Task } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Demo state, shared by the laptop and the phone                      */
/* ------------------------------------------------------------------ */

interface Row {
  id: number;
  title: string;
  sub: string;
  right: string;
  priority: Priority;
}

const PHRASES = [
  "Call the dentist tomorrow at 3pm",
  "Send the invoice to Marta by Friday, urgent",
  "Buy oat milk tonight #home",
  "Book flights to Lisbon next Monday",
];

const SEED: Row[] = [
  { id: -1, title: "Prepare Monday standup", sub: "Monday · #work", right: "9:30 AM", priority: "normal" },
  { id: -2, title: "Water the plants", sub: "Today · #home", right: "6:00 PM", priority: "normal" },
  { id: -3, title: "Renew passport", sub: "High priority", right: "Mar 2", priority: "high" },
  { id: -4, title: "Plan weekend trip", sub: "Inbox", right: "", priority: "normal" },
];

const TILE: Record<Priority, { bg: string; ring: string }> = {
  high: { bg: "bg-[#fdebe6]", ring: "border-[#e8694a]" },
  normal: { bg: "bg-brand-tint", ring: "border-brand/45" },
  low: { bg: "bg-[#eef0f4]", ring: "border-[#b4b8c5]" },
};

function toRow(phrase: string, id: number): Row | null {
  const parsed = parseTask(phrase);
  if (!parsed) return null;
  const task: Task = { ...parsed, id: String(id), done: false, createdAt: 0 };
  const now = Date.now();
  return {
    id,
    title: parsed.title,
    sub: subtitle(task, now),
    right: rightLabel(task, now),
    priority: parsed.priority,
  };
}

function useDemo() {
  const reduced = useReducedMotion();
  const now = useNow();
  const [rows, setRows] = useState<Row[]>(SEED);
  const [typed, setTyped] = useState("");
  const [listening, setListening] = useState(false);
  const nextId = useRef(1);

  useEffect(() => {
    if (reduced) return;
    let cancelled = false;
    const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

    (async () => {
      let i = 0;
      await sleep(2200);
      while (!cancelled) {
        const phrase = PHRASES[i % PHRASES.length];

        setListening(true);
        await sleep(1100);
        setListening(false);

        for (let c = 1; c <= phrase.length; c++) {
          if (cancelled) return;
          setTyped(phrase.slice(0, c));
          await sleep(34);
        }
        await sleep(1000);
        if (cancelled) return;

        const row = toRow(phrase, nextId.current++);
        if (row) setRows((prev) => [row, ...prev].slice(0, 4));
        setTyped("");
        i++;
        await sleep(2800);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reduced]);

  const parsed = useMemo(() => (typed ? parseTask(typed) : null), [typed]);
  const due = parsed && now != null ? dueLabel(parsed, now) : null;
  const urgent = parsed?.priority === "high";

  return { rows, typed, listening, due, urgent, now };
}

type Demo = ReturnType<typeof useDemo>;

/* ------------------------------------------------------------------ */
/* Shared pieces of the mini app                                       */
/* ------------------------------------------------------------------ */

function MiniComposer({ demo, compact = false }: { demo: Demo; compact?: boolean }) {
  const { typed, listening } = demo;
  return (
    <div
      className={`flex items-center rounded-full bg-white shadow-[0_1px_2px_rgba(16,18,40,0.05),0_10px_24px_-12px_rgba(60,70,140,0.3)] ring-1 ring-black/[0.05] ${
        compact ? "h-9 gap-2 pl-3 pr-1" : "h-11 gap-2.5 pl-4 pr-1.5"
      }`}
    >
      <PlusIcon className={compact ? "size-3.5 text-faint" : "size-4 text-faint"} />
      <span
        className={`min-w-0 flex-1 truncate ${compact ? "text-[11px]" : "text-[13.5px]"} ${
          typed ? "text-ink" : "text-faint"
        }`}
      >
        {listening ? "Listening…" : typed || "Add a task, or tap the mic and speak"}
        {typed && (
          <span className="ml-px inline-block h-3.5 w-px translate-y-0.5 animate-pulse bg-ink/60" />
        )}
      </span>
      {listening && (
        <span className="flex h-4 items-center gap-[2px] text-brand" aria-hidden="true">
          {[0, 0.15, 0.3, 0.1].map((d, i) => (
            <span key={i} className="wave-bar !h-3 !w-[2px]" style={{ animationDelay: `${d}s` }} />
          ))}
        </span>
      )}
      <span
        className={`grid place-items-center rounded-full transition-colors duration-300 ${
          compact ? "size-6" : "size-8"
        } ${listening ? "bg-brand text-white" : "text-ink/60"}`}
      >
        <MicIcon className={compact ? "size-3.5" : "size-4"} />
      </span>
    </div>
  );
}

function MiniChips({ demo }: { demo: Demo }) {
  return (
    <div className="flex h-9 items-center justify-center gap-1.5">
      <AnimatePresence>
        {demo.due && (
          <motion.span
            key="due"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-black/[0.06]"
          >
            <CalendarIcon className="size-3 text-brand" />
            {demo.due}
          </motion.span>
        )}
        {demo.urgent && (
          <motion.span
            key="prio"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-black/[0.06]"
          >
            <FlagIcon className="size-3 text-[#e8694a]" />
            High priority
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function MiniRows({ rows, compact = false }: { rows: Row[]; compact?: boolean }) {
  return (
    <ul className="mt-2">
      <AnimatePresence initial={false} mode="popLayout">
        {rows.map((row) => {
          const tone = TILE[row.priority];
          return (
            <motion.li
              key={row.id}
              layout="position"
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className={`flex items-center ${compact ? "gap-2.5 py-1.5" : "gap-3 px-2 py-2"}`}
            >
              <span
                className={`grid shrink-0 place-items-center ${tone.bg} ${
                  compact ? "size-7 rounded-[9px]" : "size-8 rounded-[10px]"
                }`}
              >
                <span
                  className={`rounded-full border-2 bg-white/50 ${tone.ring} ${
                    compact ? "size-3" : "size-3.5"
                  }`}
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className={`truncate font-semibold leading-tight ${compact ? "text-[11.5px]" : "text-[13.5px]"}`}>
                  {row.title}
                </p>
                <p className={`truncate text-muted ${compact ? "text-[10px]" : "text-[12px]"}`}>{row.sub}</p>
              </div>
              <span className={`shrink-0 tabular-nums ${compact ? "text-[11.5px]" : "text-[15px]"}`}>
                {row.right}
              </span>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

const WASH =
  "radial-gradient(60% 90% at 12% 0%, #c3cdf6 0%, transparent 70%), radial-gradient(55% 90% at 92% 0%, #f7d6de 0%, transparent 70%), radial-gradient(50% 80% at 50% 0%, #ece3f8 0%, transparent 70%)";

const FADE_MASK = "linear-gradient(to bottom, black 30%, transparent)";

/* ------------------------------------------------------------------ */
/* System icons                                                        */
/* ------------------------------------------------------------------ */

const WifiIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" {...p}>
    <path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0" />
    <circle cx="12" cy="19.5" r="1.1" fill="currentColor" stroke="none" />
  </svg>
);

const BatteryIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 28 14" width="22" height="11" aria-hidden="true" {...p}>
    <rect x="0.5" y="0.5" width="23" height="13" rx="3.6" fill="none" stroke="currentColor" opacity="0.4" />
    <rect x="2.5" y="2.5" width="17" height="9" rx="2.2" fill="currentColor" />
    <path d="M25 4.6v4.8c1-.3 1.8-1.2 1.8-2.4S26 4.9 25 4.6z" fill="currentColor" opacity="0.45" />
  </svg>
);

const SignalIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 18 12" width="17" height="11" fill="currentColor" aria-hidden="true" {...p}>
    <rect x="0" y="8" width="3" height="4" rx="1" />
    <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
    <rect x="10" y="3" width="3" height="9" rx="1" />
    <rect x="15" y="0" width="3" height="12" rx="1" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* MacBook                                                             */
/* ------------------------------------------------------------------ */

function MenuBar({ now }: { now: number | null }) {
  const items = ["File", "Edit", "View", "Window", "Help"];
  return (
    <div className="relative z-20 flex h-[26px] items-center gap-4 bg-white/60 px-4 text-[11.5px] text-ink backdrop-blur-xl">
      <LogoMark size={13} className="text-brand" />
      <span className="font-semibold">Outloud</span>
      {items.map((item) => (
        <span key={item} className="hidden text-ink/80 lg:inline">
          {item}
        </span>
      ))}
      <span className="ml-auto flex items-center gap-3 text-ink/85">
        <WifiIcon />
        <BatteryIcon />
        <span className="tabular-nums">
          {now != null
            ? `${new Date(now).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}  ${new Date(
                now,
              ).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
            : " "}
        </span>
      </span>
    </div>
  );
}

function MacBook({ demo }: { demo: Demo }) {
  const { now } = demo;
  return (
    <div className="rounded-t-[24px] bg-gradient-to-b from-[#dfe2e8] via-[#b9bec8] to-[#a3a9b5] p-[2.5px] shadow-[0_50px_100px_-30px_rgba(10,30,90,0.55)]">
      <div className="relative rounded-t-[22px] bg-[#050506] px-[12px] pt-[12px]">
        {/* Notch and camera */}
        <div className="absolute left-1/2 top-[12px] z-30 flex h-[19px] w-[116px] -translate-x-1/2 items-center justify-center rounded-b-[11px] bg-[#050506]">
          <span className="size-[6px] rounded-full bg-[#101826] ring-1 ring-[#1d2433]">
            <span className="m-[1.5px] block size-[3px] rounded-full bg-[#2c3b5a]" />
          </span>
        </div>

        <div className="relative h-[520px] overflow-hidden rounded-t-[9px] bg-[#f6f6fa] text-left text-ink">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-60"
            style={{ background: WASH, maskImage: FADE_MASK, WebkitMaskImage: FADE_MASK }}
          />
          <MenuBar now={now} />

          <div className="relative mx-auto max-w-[440px] px-5 pt-10">
            <div className="flex items-center justify-center gap-2.5 text-[30px] font-semibold tracking-tight">
              <LogoMark size={26} className="text-brand" />
              Outloud
            </div>
            <p className="mt-2 h-4 text-center text-[12px] text-ink/75">
              {now != null &&
                new Date(now).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}
            </p>

            <div className="mt-6">
              <MiniComposer demo={demo} />
            </div>
            <MiniChips demo={demo} />
            <div className="hairline" />

            <h3 className="mt-5 text-[22px] font-semibold tracking-tight">Good Morning</h3>
            <MiniRows rows={demo.rows} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* iPhone 17                                                           */
/* ------------------------------------------------------------------ */

function IPhone({ demo }: { demo: Demo }) {
  const rail = "absolute w-[3px] bg-gradient-to-b from-[#c9cfd9] to-[#8f97a6]";
  return (
    <div className="relative w-[256px]">
      {/* Side buttons */}
      <span className={`${rail} -left-[2.5px] top-[96px] h-[28px] rounded-l-[2px]`} />
      <span className={`${rail} -left-[2.5px] top-[146px] h-[48px] rounded-l-[2px]`} />
      <span className={`${rail} -left-[2.5px] top-[204px] h-[48px] rounded-l-[2px]`} />
      <span className={`${rail} -right-[2.5px] top-[160px] h-[78px] rounded-r-[2px]`} />

      <div className="rounded-[52px] bg-gradient-to-br from-[#e9edf3] via-[#9ba3b1] to-[#d6dbe3] p-[3px] shadow-[0_40px_80px_-24px_rgba(10,30,90,0.6)]">
        <div className="rounded-[49px] bg-[#050506] p-[8px]">
          <div className="relative h-[540px] overflow-hidden rounded-[41px] bg-[#f6f6fa] text-left text-ink">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-52"
              style={{ background: WASH, maskImage: FADE_MASK, WebkitMaskImage: FADE_MASK }}
            />

            {/* Dynamic Island */}
            <div className="absolute left-1/2 top-[10px] z-30 h-[30px] w-[98px] -translate-x-1/2 rounded-full bg-[#050506]">
              <span className="absolute right-[14px] top-1/2 size-[9px] -translate-y-1/2 rounded-full bg-[#0e1522] ring-1 ring-[#1b2335]" />
            </div>

            {/* Status bar */}
            <div className="absolute inset-x-0 top-0 z-20 flex h-[50px] items-center justify-between px-7 pt-[6px] text-ink">
              <span className="text-[14px] font-semibold tracking-tight">9:41</span>
              <span className="flex items-center gap-1.5">
                <SignalIcon />
                <WifiIcon width={15} height={15} />
                <BatteryIcon />
              </span>
            </div>

            <div className="relative px-5 pt-[72px]">
              <div className="flex items-center justify-center gap-2 text-[22px] font-semibold tracking-tight">
                <LogoMark size={19} className="text-brand" />
                Outloud
              </div>
              <div className="mt-4">
                <MiniComposer demo={demo} compact />
              </div>
              <MiniChips demo={demo} />
              <div className="hairline" />
              <h3 className="mt-4 text-[18px] font-semibold tracking-tight">Good Morning</h3>
              <MiniRows rows={demo.rows} compact />
            </div>

            {/* Home indicator */}
            <div className="absolute bottom-[8px] left-1/2 z-20 h-[4.5px] w-[104px] -translate-x-1/2 rounded-full bg-ink/80" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function DemoWindow() {
  const demo = useDemo();

  return (
    <div className="relative mx-auto w-full max-w-[900px] text-left">
      <motion.div
        initial={{ opacity: 0, y: 120 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mx-auto w-[256px] md:absolute md:left-[-8px] md:top-[150px] md:mx-0 lg:left-[-110px]"
      >
        <IPhone demo={demo} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 90 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="hidden md:block"
      >
        <MacBook demo={demo} />
      </motion.div>
    </div>
  );
}
