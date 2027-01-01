"use client";

// The landing page's schedule: a working miniature of the calendar. One post waits
// for its time. It hops between free slots until the visitor puts it somewhere.

import { useEffect, useRef, useState } from "react";
import { PlatformIcon } from "@/components/PlatformIcon";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TIMES = ["9:00 am", "12:00 pm", "5:00 pm"];

// "day-time" → a sample post already on the calendar.
const FIXED: Record<string, { title: string; on: string[]; posted?: boolean }> = {
  "0-0": { title: "Meet our kiln", on: ["youtube", "tiktok", "instagram"], posted: true },
  "0-2": { title: "Open studio day", on: ["facebook", "linkedin"], posted: true },
  "1-1": { title: "Glazing in 40 seconds", on: ["tiktok", "instagram"], posted: true },
  "2-0": { title: "Two places left", on: ["facebook", "instagram"] },
  "3-2": { title: "Student work: March", on: ["linkedin", "facebook"] },
  "4-0": { title: "Fix a cracked bowl", on: ["youtube", "tiktok"] },
  "5-1": { title: "Saturday class live", on: ["instagram", "facebook"] },
  "6-2": { title: "Next term's dates", on: ["facebook", "linkedin"] },
};
const TOUR = ["2-1", "4-2", "3-0", "4-1"];
const ON = ["youtube", "instagram", "tiktok"];
// Monday and Tuesday are over in this week.
const free = (key: string) => Number(key[0]) >= 2 && !(key in FIXED);

export function WeekStage() {
  const [at, setAt] = useState(TOUR[0]);
  const [handsOn, setHandsOn] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (handsOn || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = false;
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    if (stage.current) watch.observe(stage.current);
    const t = setInterval(() => {
      if (seen && !document.hidden) setAt((k) => TOUR[(TOUR.indexOf(k) + 1) % TOUR.length]);
    }, 2800);
    return () => { watch.disconnect(); clearInterval(t); };
  }, [handsOn]);

  const put = (key: string) => { setHandsOn(true); setAt(key); };
  const [day, time] = at.split("-").map(Number);

  return (
    <div ref={stage} className="min-w-0 rounded-3xl border border-brand-200 bg-background p-3 dark:border-white/10 dark:bg-slate-900 sm:p-4" aria-label="Example week">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-white p-3 dark:bg-slate-800">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-slate-950">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15l13-7.5z" /></svg>
        </span>
        <p className="min-w-0 flex-1 leading-snug">
          <span className="block truncate font-bold text-slate-950 dark:text-white">Throw your first bowl.mp4</span>
          <span className="block text-sm text-slate-700 dark:text-slate-300">
            Goes out on <strong key={at} className="anim-reveal inline-block font-bold text-brand-600 dark:text-brand-400">{DAYS[day]}, {TIMES[time]}</strong>
          </span>
        </p>
        <span className="flex gap-1.5">{ON.map((p) => <PlatformIcon key={p} platform={p} size={20} />)}</span>
      </div>

      <div className="mt-3 grid grid-cols-5 gap-px overflow-hidden rounded-2xl bg-brand-200 dark:bg-white/10 sm:grid-cols-7">
        {DAYS.map((d, i) => (
          <p key={d} className={`bg-white px-1.5 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-950 dark:text-slate-300 ${i > 4 ? "hidden sm:block" : ""}`}>{d.slice(0, 3)}</p>
        ))}
        {TIMES.flatMap((t, row) => DAYS.map((d, col) => {
          const key = `${col}-${row}`;
          const post = FIXED[key];
          const mine = key === at;
          return (
            <div key={key} className={`h-[74px] min-w-0 bg-white p-1 dark:bg-slate-950 ${col > 4 ? "hidden sm:block" : ""}`}>
              {mine ? (
                <div className="anim-land flex h-full flex-col justify-between rounded-lg bg-brand-500 p-1 text-slate-950 sm:p-1.5 shadow-[0_10px_20px_-10px_rgba(92,38,17,0.7)]" style={{ "--from-y": "-18px" } as React.CSSProperties}>
                  <p className="whitespace-nowrap text-[10px] font-bold leading-tight sm:text-[11px]">{t}</p>
                  <p className="line-clamp-3 text-[10px] font-semibold leading-tight sm:line-clamp-2 sm:text-[11px]">Throw your first bowl</p>
                  <span className="hidden gap-1 sm:flex">{ON.map((p) => <PlatformIcon key={p} platform={p} size={12} />)}</span>
                </div>
              ) : post ? (
                <div className={`flex h-full flex-col justify-between rounded-lg p-1 sm:p-1.5 ${post.posted ? "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200" : "bg-brand-100 text-brand-900 dark:bg-brand-950 dark:text-brand-200"}`}>
                  <p className="line-clamp-2 text-[11px] font-semibold leading-tight">{post.title}</p>
                  {post.posted
                    ? <p className="text-[11px] font-bold leading-tight"><span className="hidden sm:inline">✓ </span>Posted</p>
                    : <span className="flex gap-1">{post.on.map((p) => <PlatformIcon key={p} platform={p} size={12} />)}</span>}
                </div>
              ) : free(key) ? (
                <button type="button" aria-label={`Move the post to ${d}, ${t}`} onClick={() => put(key)} className="group flex h-full w-full cursor-pointer items-center justify-center rounded-lg text-brand-600 transition-colors hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-400 dark:hover:bg-brand-950">
                  <svg className="opacity-35 transition-opacity group-hover:opacity-100" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
                </button>
              ) : null}
            </div>
          );
        }))}
      </div>
      <p className="px-1 pt-2.5 text-sm text-slate-700 dark:text-slate-300">Press a free slot to move the orange post.</p>
    </div>
  );
}
