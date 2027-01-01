"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlatformIcon } from "@/components/PlatformIcon";
import { Select } from "@/components/Select";
import { Sheet } from "@/components/Sheet";
import { dayKey } from "@/lib/local-time";
import { PLATFORM_MAP } from "@/lib/platforms";
import { useHydrated } from "@/lib/use-hydrated";
import { PostPanel } from "./post-panel";

interface CalEvent {
  id: string; // request id
  title: string;
  date: string;
  status: string;
  profile: string;
  platforms: string[];
}

type View = "month" | "week" | "day";

const STATUS_COLORS: Record<string, string> = {
  publishing: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600",
  scheduled: "bg-brand-100 dark:bg-brand-950 text-brand-700 dark:text-brand-300 border-brand-200 dark:border-brand-800",
  published: "bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800",
  partial: "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  failed: "bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800",
};

// "Today" and every date here follow the visitor's clock, so the grid is drawn in
// the browser only.
export function CalendarClient(props: React.ComponentProps<typeof CalendarView>) {
  if (!useHydrated()) {
    return <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Calendar</h1>;
  }
  return <CalendarView {...props} />;
}

function CalendarView({
  events,
  profiles,
  weekStart,
  opened,
}: {
  events: CalEvent[];
  profiles: string[];
  weekStart: string;
  opened: string | null;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState(opened);
  // The day to start a post on, or "any" from the button.
  const [newDay, setNewDay] = useState<Date | "any" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [view, setView] = useState<View>("week");
  const [cursor, setCursor] = useState(() => new Date(events.find((e) => e.id === opened)?.date ?? Date.now()));
  const [platformFilter, setPlatformFilter] = useState("all");
  const [profileFilter, setProfileFilter] = useState("all");

  const filtered = events.filter(
    (e) =>
      (platformFilter === "all" || e.platforms.includes(platformFilter)) &&
      (profileFilter === "all" || e.profile === profileFilter)
  );

  const weekStartIdx = weekStart === "sunday" ? 0 : 1;

  const days = useMemo(() => {
    const list: Date[] = [];
    const d = new Date(cursor);
    if (view === "day") {
      list.push(new Date(d));
    } else if (view === "week") {
      const day = d.getDay();
      const diff = (day - weekStartIdx + 7) % 7;
      d.setDate(d.getDate() - diff);
      for (let i = 0; i < 7; i++) {
        list.push(new Date(d));
        d.setDate(d.getDate() + 1);
      }
    } else {
      d.setDate(1);
      const day = d.getDay();
      const diff = (day - weekStartIdx + 7) % 7;
      d.setDate(d.getDate() - diff);
      for (let i = 0; i < 42; i++) {
        list.push(new Date(d));
        d.setDate(d.getDate() + 1);
      }
    }
    return list;
  }, [cursor, view, weekStartIdx]);

  function shift(dir: number) {
    const d = new Date(cursor);
    if (view === "day") d.setDate(d.getDate() + dir);
    else if (view === "week") d.setDate(d.getDate() + dir * 7);
    else d.setMonth(d.getMonth() + dir);
    setCursor(d);
  }

  function eventsOn(day: Date) {
    return filtered.filter((e) => {
      const d = new Date(e.date);
      return d.getFullYear() === day.getFullYear() && d.getMonth() === day.getMonth() && d.getDate() === day.getDate();
    }).sort((a, b) => a.date.localeCompare(b.date));
  }

  const today = new Date();
  const isToday = (d: Date) => d.toDateString() === today.toDateString();
  // Posts can be added from today on.
  const isOpen = (d: Date) => dayKey(d) >= dayKey(today);
  const shade = (d: Date) =>
    `${isToday(d) ? "bg-brand-50 dark:bg-brand-950/40" : "bg-white dark:bg-slate-950"} ${isOpen(d) ? "cursor-pointer transition-colors hover:bg-brand-50 dark:hover:bg-slate-900" : ""}`;
  // The whole square starts a post; its date is the button a keyboard reaches.
  const cell = (d: Date) => ({
    onClick: (e: React.MouseEvent) => { if (isOpen(d) && !(e.target as HTMLElement).closest("button")) setNewDay(d); },
  });
  const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

  const closePanel = useCallback(() => {
    setPanel(null);
    window.history.replaceState(null, "", "/calendar");
  }, []);
  const changed = useCallback((done?: string) => {
    if (done) {
      setMessage(done);
      closePanel();
    }
    router.refresh();
  }, [closePanel, router]);

  const rangeLabel =
    view === "month"
      ? cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })
      : view === "day"
        ? cursor.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric", year: "numeric" })
        : `${days[0].toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${days[6].toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;

  const allPlatforms = [...new Set(events.flatMap((e) => e.platforms))];

  return (
    <div>
      <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Calendar</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Press a post to read it, move it or open its links. Press a day to start a new one.
      </p>
      {message && <p role="status" className="anim-reveal mt-3 text-sm font-semibold text-green-700 dark:text-green-400">{message}</p>}

      <div className="card mt-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <button onClick={() => shift(-1)} aria-label="Previous" className="btn-secondary px-2.5 py-1.5">‹</button>
            <button onClick={() => setCursor(new Date())} className="btn-secondary py-1.5">Today</button>
            <button onClick={() => shift(1)} aria-label="Next" className="btn-secondary px-2.5 py-1.5">›</button>
          </div>
          <span className="text-lg font-bold text-slate-900 dark:text-white">{rangeLabel}</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
              {(["month", "week", "day"] as View[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`rounded-md px-3 py-1 text-sm font-medium capitalize transition-colors cursor-pointer ${
                    view === v ? "bg-brand-600 text-white" : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <Select
              className="w-40"
              ariaLabel="Filter platforms"
              value={platformFilter}
              onChange={setPlatformFilter}
              options={[{ value: "all", label: "Platforms" }, ...allPlatforms.map((p) => ({ value: p, label: PLATFORM_MAP[p]?.name ?? p }))]}
            />
            <Select
              className="w-40"
              ariaLabel="Filter profiles"
              value={profileFilter}
              onChange={setProfileFilter}
              options={[{ value: "all", label: "All Profiles" }, ...profiles.map((p) => ({ value: p, label: p }))]}
            />
            <button type="button" onClick={() => setNewDay("any")} className="btn-primary py-1.5">New post</button>
          </div>
        </div>

        {view === "month" ? (
          <div className="mt-4 grid grid-cols-7 gap-px rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
            {days.slice(0, 7).map((d) => (
              <div key={`h-${d.toISOString()}`} className="bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                {d.toLocaleDateString(undefined, { weekday: "short" })}
              </div>
            ))}
            {days.map((d) => {
              const evts = eventsOn(d);
              const inMonth = d.getMonth() === cursor.getMonth();
              return (
                <div key={d.toISOString()} {...cell(d)} className={`group min-h-24 min-w-0 md:min-h-[calc((100vh-330px)/6)] p-1 sm:p-1.5 ${shade(d)} ${inMonth ? "" : "opacity-50"}`}>
                  <DayButton day={d} today={isToday(d)} open={isOpen(d)} onNew={() => setNewDay(d)}>{d.getDate()}</DayButton>
                  <div className="mt-1 space-y-1">
                    {evts.slice(0, 3).map((e) => (
                      <button key={e.id} type="button" onClick={() => setPanel(e.id)} title={e.title} className={`block w-full cursor-pointer truncate rounded border px-0.5 py-0.5 text-left text-[11px] sm:px-1 sm:text-xs font-medium transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:brightness-125 ${STATUS_COLORS[e.status]}`}>
                        <span className="sm:hidden" aria-hidden>{new Date(e.date).toLocaleTimeString(undefined, { hour: "numeric" })}</span><span className="sr-only sm:not-sr-only"><span className="tabular-nums">{time(e.date)}</span> {e.title}</span>
                      </button>
                    ))}
                    {evts.length > 3 && (
                      <button type="button" onClick={() => { setCursor(d); setView("day"); }} className="cursor-pointer text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">{evts.length - 3} more</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className={`mt-4 grid gap-px rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 ${view === "week" ? "md:grid-cols-7" : ""}`}>
            {days.map((d) => (
              <div key={d.toISOString()} {...cell(d)} className={`group min-w-0 p-2 md:min-h-[calc(100vh-270px)] ${shade(d)}`}>
                <DayButton day={d} today={isToday(d)} open={isOpen(d)} onNew={() => setNewDay(d)}>
                  {d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
                </DayButton>
                <div className="mt-2 space-y-1.5">
                  {eventsOn(d).map((e) => (
                    <button key={e.id} type="button" onClick={() => setPanel(e.id)} className={`block w-full cursor-pointer rounded-lg border p-2 text-left transition hover:-translate-y-px hover:shadow-md focus-visible:outline-2 focus-visible:outline-brand-500 ${STATUS_COLORS[e.status]}`}>
                      <span className="block text-xs font-semibold tabular-nums">{time(e.date)}</span>
                      <span className="line-clamp-2 break-words text-sm font-semibold leading-snug">{e.title}</span>
                      <span className="mt-1.5 flex flex-wrap gap-1">
                        {e.platforms.map((p) => <PlatformIcon key={p} platform={p} size={14} />)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          {Object.entries({ scheduled: "Scheduled", publishing: "Publishing", published: "Published", partial: "Partly published", failed: "Failed" }).map(([k, label]) => (
            <span key={k} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full border ${STATUS_COLORS[k]}`} /> {label}
            </span>
          ))}
          <Link href="/calendar/queue" className="ml-auto font-medium text-brand-600 dark:text-brand-400 hover:underline">
            Posting times for your queue
          </Link>
        </div>
      </div>

      {panel && <PostPanel key={panel} requestId={panel} onClose={closePanel} onChanged={changed} />}
      {newDay && <NewPost day={newDay === "any" ? null : newDay} onClose={() => setNewDay(null)} />}
    </div>
  );
}

function DayButton({ day, today, open, onNew, children }: { day: Date; today: boolean; open: boolean; onNew: () => void; children: React.ReactNode }) {
  const look = `rounded-md px-1.5 py-0.5 text-xs font-semibold ${today ? "bg-brand-600 text-white" : "text-slate-700 dark:text-slate-300"}`;
  if (!open) return <span className="flex"><span className={look}>{children}</span></span>;
  return (
    <span className="flex items-center justify-between">
      <button
        type="button"
        onClick={onNew}
        aria-label={`New post on ${day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}`}
        className={`${look} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500`}
      >
        {children}
      </button>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden className="mr-0.5 hidden text-brand-600 opacity-0 transition-opacity group-hover:opacity-100 dark:text-brand-400 sm:block"><path d="M12 5v14M5 12h14" /></svg>
    </span>
  );
}

const KINDS = [
  { href: "/video", label: "A video", does: "Add one file and send it to YouTube, Instagram, TikTok and more", icon: "M4 5h12v14H4zM16 10l5-3v10l-5-3" },
  { href: "/social", label: "A social post", does: "Words for Facebook, LinkedIn and others, with an image if you like", icon: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5" },
];

function NewPost({ day, onClose }: { day: Date | null; onClose: () => void }) {
  const title = day ? `New post for ${day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}` : "New post";
  return (
    <Sheet label={title} onClose={onClose}>
      <h2 className="pr-10 text-xl font-bold tracking-tight">{title}</h2>
      <div className="mt-4 grid gap-3">
        {KINDS.map((k) => (
          <Link
            key={k.href}
            href={day ? `${k.href}?on=${dayKey(day)}` : k.href}
            className="group flex items-center gap-4 rounded-2xl border-2 border-slate-200 p-4 transition duration-150 hover:border-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-white/10"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-slate-950 transition-transform group-hover:-rotate-6">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={k.icon} /></svg>
            </span>
            <span>
              <span className="block font-semibold">{k.label}</span>
              <span className="block text-sm text-slate-600 dark:text-slate-400">{k.does}</span>
            </span>
          </Link>
        ))}
      </div>
    </Sheet>
  );
}
