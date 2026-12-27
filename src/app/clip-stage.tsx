"use client";

// Landing hero: a working miniature of the product. One clip or one written post
// is dealt out to the networks that are switched on, each showing it its own way.
// The two take turns while the hero is on screen, until the visitor takes over.

import { useEffect, useRef, useState } from "react";
import { PlatformIcon } from "@/components/PlatformIcon";

const MODES = [
  { id: "video", label: "A video", channels: ["youtube", "instagram", "tiktok"] },
  { id: "social", label: "A social post", channels: ["facebook", "linkedin", "instagram"] },
] as const;
type Mode = (typeof MODES)[number]["id"];

const NAMES: Record<string, string> = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", linkedin: "LinkedIn" };
const FROM: Record<string, React.CSSProperties> = Object.fromEntries(
  Object.entries({ youtube: ["60%", "70%", "-5deg"], facebook: ["60%", "50%", "-5deg"], instagram: ["30%", "-45%", "4deg"], linkedin: ["-40%", "60%", "5deg"], tiktok: ["-60%", "-45%", "7deg"] })
    .map(([k, [x, y, r]]) => [k, { "--from-x": x, "--from-y": y, "--from-r": r } as React.CSSProperties])
);

const WORDS = ["Build", "your", "first", "app"];

// The sample clip. "slice" crops it like object-fit: cover, so each frame shows
// what that network would really show.
function Clip({ wide = false }: { wide?: boolean }) {
  return (
    <span className="absolute inset-0 block overflow-hidden bg-[#ffd23f]">
      <svg viewBox={wide ? "-95 116 370 208" : "0 0 180 320"} preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
        <circle cx="90" cy="150" r="96" fill="#ff8a5b" />
        <path d="M30 320c0-58 26-84 60-84s60 26 60 84Z" fill="#5c2611" />
        <path d="M78 214h24v30c0 8-24 8-24 0Z" fill="#9c5a3c" />
        <ellipse cx="90" cy="184" rx="32" ry="38" fill="#b86f4b" />
        <path d="M56 184c-6-46 16-58 36-58s40 14 32 58c-4-18-12-28-20-32-14 8-34 8-42 6-4 6-6 14-6 26Z" fill="#1d1a26" />
        <circle cx="78" cy="186" r="3" fill="#1d1a26" />
        <circle cx="102" cy="186" r="3" fill="#1d1a26" />
        <path d="M80 202c6 7 14 7 20 0" stroke="#1d1a26" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="40" y="262" width="100" height="58" rx="6" fill="#e8eef2" />
        <path d="M80 284l-10 9 10 9M100 284l10 9-10 9" stroke="#5c2611" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="absolute inset-x-0 bottom-[24%] flex justify-center px-1 text-[10px] sm:text-[11px] font-bold leading-5 text-slate-950">
        <span className="whitespace-nowrap rounded-md bg-white px-1.5">
          {WORDS.map((w, i) => (
            <span key={w} className="anim-word inline-block" style={{ animationDelay: `${i * 0.6}s` }}>{w}</span>
          ))}
        </span>
      </span>
    </span>
  );
}

function Posted({ delay }: { delay: number }) {
  return (
    <span
      className="anim-pop absolute -right-2 -top-2 z-10 flex items-center gap-1 rounded-full bg-green-700 px-2 py-0.5 text-xs font-bold text-white shadow"
      style={{ animationDelay: `${delay}s` }}
    >
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5L20 7" /></svg>
      Posted
    </span>
  );
}

// The picture for the sample post: a bowl on a potter's wheel.
function Picture() {
  return (
    <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width="200" height="200" fill="#fbe6d9" />
      <circle cx="150" cy="52" r="26" fill="#ffd23f" />
      <path d="M0 150c40-14 160-14 200 0v50H0Z" fill="#7c300e" />
      <ellipse cx="100" cy="152" rx="70" ry="15" fill="#5c2611" />
      <ellipse cx="100" cy="146" rx="62" ry="12" fill="#cfc9bb" />
      <path d="M46 84c2 40 26 62 54 62s52-22 54-62Z" fill="#e8743b" />
      <path d="M50 104c30 9 70 9 100 0l-3 12c-28 8-66 8-94 0Z" fill="#b24a18" />
      <ellipse cx="100" cy="84" rx="54" ry="13" fill="#f3ae86" />
      <ellipse cx="100" cy="86" rx="44" ry="9" fill="#9e3d0f" />
    </svg>
  );
}

const CARD = "anim-land relative rounded-2xl bg-white p-2 shadow-[0_18px_40px_-18px_rgba(92,38,17,0.45)] dark:bg-slate-800";
const EMPTY = "rounded-2xl border-2 border-dashed border-brand-900/15 dark:border-white/15";
const TURN_MS = 7000;

/** Where one network's copy lands, or an outline while that network is off. */
function Slot({ id, order, run, className = "", card = CARD, children }: { id: string; order: number; run: number; className?: string; card?: string; children: React.ReactNode }) {
  const show = run > 0 && order >= 0;
  return (
    <div className={`relative ${className} ${show ? "" : EMPTY}`}>
      <figure key={run} className={`${card} ${show ? "" : "invisible"}`} style={{ ...FROM[id], animationDelay: `${order * 0.16}s` }}>
        {show && <Posted delay={0.75 + order * 0.3} />}
        {children}
      </figure>
    </div>
  );
}

function Head({ id, name }: { id: string; name: string }) {
  return (
    <figcaption className="flex items-center gap-2 px-1 pb-2">
      <PlatformIcon platform={id} size={18} />
      <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">{name}</span>
    </figcaption>
  );
}

const SAID = "px-1 pb-2 text-[13px] leading-snug text-slate-800 dark:text-slate-200";

export function ClipStage() {
  const [mode, setMode] = useState<Mode>("video");
  const [off, setOff] = useState<Record<string, boolean>>({});
  const [run, setRun] = useState(0); // 0 = waiting, then one per publish
  const [handsOn, setHandsOn] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setRun(1), 500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (handsOn || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = true;
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    if (stage.current) watch.observe(stage.current);
    const t = setInterval(() => {
      if (!seen || document.hidden) return;
      setMode((m) => (m === "video" ? "social" : "video"));
      setRun((r) => r + 1);
    }, TURN_MS);
    return () => { watch.disconnect(); clearInterval(t); };
  }, [handsOn]);

  function play(next: Mode) {
    setHandsOn(true);
    setMode(next);
    setRun((r) => r + 1);
  }

  const channels = MODES.find((m) => m.id === mode)!.channels;
  const active = channels.filter((c) => !off[c]);
  const slot = (id: string, of: Mode) => ({ id, run, order: of === mode ? active.findIndex((c) => c === id) : -1 });
  // Both layouts share one cell, so the page doesn't move when they swap.
  const layer = (of: Mode) => `col-start-1 row-start-1 grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-3 sm:gap-4 ${of === mode ? "" : "invisible"}`;

  return (
    <div ref={stage} className="mx-auto w-full max-w-[520px]">
      <div className="mb-3 flex gap-6 border-b border-brand-900/15 dark:border-white/15">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            onClick={() => play(m.id)}
            className={`-mb-px cursor-pointer border-b-[3px] pb-2 pt-1 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
              mode === m.id ? "border-brand-500 text-slate-950 dark:text-white" : "border-transparent text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid">
        <div className={`${layer("video")} grid-rows-[auto_auto] sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]`} aria-hidden={mode !== "video"}>
          <Slot {...slot("youtube", "video")} className="self-end">
            <span className="relative block aspect-video overflow-hidden rounded-xl">
              <Clip wide />
              <span className="absolute inset-x-0 bottom-0 h-1 bg-black/25"><span className="anim-playhead block h-full bg-[#ff0000]" /></span>
            </span>
            <figcaption className="flex items-center gap-2 px-1 pb-1 pt-2">
              <PlatformIcon platform="youtube" size={20} />
              <span className="min-w-0 truncate text-[13px] font-semibold text-slate-900 dark:text-white">Build your first app in a day</span>
            </figcaption>
          </Slot>
          <Slot {...slot("tiktok", "video")} className="row-span-2" card="anim-land relative h-full rounded-3xl bg-slate-950 p-1.5 shadow-[0_24px_48px_-18px_rgba(92,38,17,0.55)]">
            <span className="relative block h-full min-h-64 overflow-hidden rounded-[18px]">
              <Clip />
              <span className="absolute left-3 top-3 text-white drop-shadow"><PlatformIcon platform="tiktok" size={20} /></span>
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-8 text-xs leading-tight text-white">
                <strong className="block truncate">@tertiarycourses</strong><span className="hidden sm:inline">No experience needed </span>#coding
              </span>
            </span>
          </Slot>
          <Slot {...slot("instagram", "video")} className="ml-auto w-[72%]">
            <Head id="instagram" name="tertiarycourses" />
            <span className="relative block aspect-[4/5] overflow-hidden rounded-xl"><Clip /></span>
          </Slot>
        </div>

        <div className={`${layer("social")} grid-rows-[auto_minmax(0,1fr)]`} aria-hidden={mode !== "social"}>
          <Slot {...slot("facebook", "social")} className="row-span-2" card={`${CARD} flex h-full flex-col`}>
            <Head id="facebook" name="Clay Corner Studio" />
            <p className={SAID}>Never touched clay before? Our weekend class for beginners starts on 6 February. Who would you bring?</p>
            <span className="relative block min-h-40 flex-1 overflow-hidden rounded-xl"><Picture /></span>
          </Slot>
          <Slot {...slot("linkedin", "social")}>
            <Head id="linkedin" name="Clay Corner Studio" />
            <p className={SAID}>Eight places. One weekend. Your first bowl. <span className="text-brand-600 dark:text-brand-400">#pottery</span></p>
          </Slot>
          <Slot {...slot("instagram", "social")} card={`${CARD} flex h-full flex-col`}>
            <Head id="instagram" name="claycorner" />
            <span className="relative block min-h-32 flex-1 overflow-hidden rounded-xl"><Picture /></span>
            <p className={`${SAID} pt-2`}>Your first bowl starts here</p>
          </Slot>
        </div>
      </div>

      {/* Controls: the same choice the real composer asks for */}
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-[0_18px_40px_-22px_rgba(92,38,17,0.5)] dark:bg-slate-800">
        <div className="flex flex-1 gap-1.5">
          {channels.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={!off[c]}
              aria-label={NAMES[c]}
              onClick={() => { setHandsOn(true); setOff((o) => ({ ...o, [c]: !o[c] })); }}
              className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border-2 transition duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
                off[c] ? "border-slate-200 opacity-50 dark:border-white/15" : "border-brand-500"
              }`}
            >
              <PlatformIcon platform={c} size={19} />
            </button>
          ))}
        </div>
        <button type="button" className="btn-primary h-11" disabled={active.length === 0} onClick={() => play(mode)}>
          Try publishing
        </button>
      </div>
    </div>
  );
}
