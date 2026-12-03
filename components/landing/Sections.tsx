"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon, CalendarIcon, CheckIcon, MicIcon } from "@/components/Icons";
import { Reveal } from "@/components/Reveal";
import { useHydrated, useNow } from "@/hooks/useClient";
import { dueLabel } from "@/lib/format";
import { parseTask } from "@/lib/parse";

const STEPS = [
  {
    icon: MicIcon,
    title: "Speak",
    body: "Tap the mic, or press M, and say a task the way you would to a person.",
  },
  {
    icon: CalendarIcon,
    title: "Understand",
    body: "Dates, times, priority and tags are pulled out of the sentence. What's left is the title.",
  },
  {
    icon: CheckIcon,
    title: "Done",
    body: "The task lands under the right day. Made a mistake? Undo is one click away.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-[1080px] scroll-mt-24 px-6 pb-8 pt-28">
      <Reveal>
        <h2 className="max-w-[560px] text-[clamp(30px,4vw,44px)] font-semibold leading-[1.08] tracking-[-0.035em]">
          From a sentence to a task in about a second
        </h2>
      </Reveal>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, body }, i) => (
          <Reveal key={title} delay={i * 0.08}>
            <div className="h-full rounded-[22px] bg-white p-7 ring-1 ring-line">
              <span className="grid size-11 place-items-center rounded-[13px] bg-brand-tint text-brand">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-6 text-[19px] font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const SAMPLES = [
  "Call the dentist tomorrow at 3pm",
  "Remind me to send the invoice by Friday, urgent",
  "Buy oat milk tonight #home",
  "Book flights to Lisbon next Monday",
];

export function Playground() {
  const [text, setText] = useState(SAMPLES[0]);
  const hydrated = useHydrated();
  const now = useNow() ?? 0;
  const parsed = hydrated ? parseTask(text) : null;
  const due = parsed ? dueLabel(parsed, now) : null;

  const rows = [
    { label: "Title", value: parsed?.title ?? "" },
    { label: "When", value: due ?? "No date found" },
    {
      label: "Priority",
      value: parsed ? { high: "High", normal: "Normal", low: "Low" }[parsed.priority] : "",
    },
    { label: "Tags", value: parsed?.tags.length ? parsed.tags.map((t) => `#${t}`).join("  ") : "None" },
  ];

  return (
    <section id="try" className="mx-auto max-w-[1080px] scroll-mt-24 px-6 py-24">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <Reveal>
          <h2 className="text-[clamp(30px,4vw,44px)] font-semibold leading-[1.08] tracking-[-0.035em]">
            Try the parser
          </h2>
          <p className="mt-5 max-w-[420px] text-[17px] leading-relaxed text-muted">
            This is the same code the app runs. It works offline, with no model and no
            server. Edit the sentence and watch the result change.
          </p>
          <ul className="mt-8 flex flex-wrap gap-2">
            {SAMPLES.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => setText(s)}
                  className={`rounded-full px-4 py-2 text-left text-[14px] ring-1 transition-[background-color,transform] duration-200 active:scale-[0.98] ${
                    text === s
                      ? "bg-ink text-white ring-ink"
                      : "bg-white text-ink/80 ring-line hover:bg-white/60"
                  }`}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="rounded-[26px] bg-white p-3 ring-1 ring-line shadow-[0_30px_60px_-40px_rgba(30,50,120,0.35)]">
            <label htmlFor="playground" className="sr-only">
              Sentence to parse
            </label>
            <input
              id="playground"
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              className="h-14 w-full rounded-[18px] bg-surface px-5 text-[17px] outline-none ring-1 ring-transparent transition-shadow focus:ring-brand/40"
            />
            <dl className="mt-2 divide-y divide-line px-2">
              {rows.map((r) => (
                <div key={r.label} className="flex items-baseline justify-between gap-6 py-4">
                  <dt className="text-[14px] text-muted">{r.label}</dt>
                  <dd className="min-w-0 truncate text-right text-[16px] font-medium">
                    {r.value || " "}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const FACTS = [
  {
    title: "No account",
    body: "There is no sign-up. Open the app and start adding tasks.",
  },
  {
    title: "Stored on your device",
    body: "Tasks are saved in your browser's local storage. Nothing is uploaded to a server.",
  },
  {
    title: "About voice",
    body: "Speech recognition is provided by your browser. In Chrome and Edge, the audio is processed by the browser vendor's speech service.",
  },
];

export function Privacy() {
  return (
    <section id="privacy" className="mx-auto max-w-[1080px] scroll-mt-24 px-6 pb-24 pt-8">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <Reveal>
          <h2 className="text-[clamp(30px,4vw,44px)] font-semibold leading-[1.08] tracking-[-0.035em]">
            Your list stays on your device
          </h2>
        </Reveal>
        <div className="divide-y divide-line border-y border-line">
          {FACTS.map((f, i) => (
            <Reveal key={f.title} delay={i * 0.07}>
              <div className="grid gap-1 py-6 sm:grid-cols-[180px_1fr] sm:gap-8">
                <h3 className="text-[16px] font-semibold">{f.title}</h3>
                <p className="text-[15px] leading-relaxed text-muted">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="mx-auto max-w-[1080px] px-6 pb-10">
      <Reveal>
        <div className="relative overflow-hidden rounded-[32px] bg-brand px-8 py-20 text-center text-white sm:px-16">
          <div
            aria-hidden="true"
            className="cloud left-[-10%] top-[-30%] h-[320px] w-[50%] !opacity-20"
            style={{ animation: "drift-a 50s ease-in-out infinite" }}
          />
          <div
            aria-hidden="true"
            className="cloud bottom-[-40%] right-[-8%] h-[320px] w-[46%] !opacity-20"
            style={{ animation: "drift-b 56s ease-in-out infinite" }}
          />
          <h2 className="relative mx-auto max-w-[620px] text-[clamp(30px,4.6vw,52px)] font-semibold leading-[1.06] tracking-[-0.04em]">
            Your next task is one sentence away
          </h2>
          <Link
            href="/app"
            className="group relative mt-9 inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-ink transition-transform duration-200 active:scale-[0.97]"
          >
            Open Outloud
            <ArrowRightIcon className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="mx-auto flex max-w-[1080px] flex-col items-start justify-between gap-3 px-6 pb-12 pt-6 text-[14px] text-muted sm:flex-row sm:items-center">
      <span>Outloud</span>
      <span>A portfolio project built with Next.js, TypeScript and Tailwind CSS.</span>
    </footer>
  );
}
