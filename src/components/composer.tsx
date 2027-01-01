"use client";

// The parts Video marketing and Social marketing share.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PlatformIcon } from "@/components/PlatformIcon";
import { SchedulePicker } from "@/components/SchedulePicker";
import { PLATFORM_MAP } from "@/lib/platforms";
import { hasPassed, longWhen, shortWhen, zoneLabel } from "@/lib/local-time";
import { useHydrated } from "@/lib/use-hydrated";
import type { PostStatus } from "@/lib/video-post";

export interface Profile {
  id: string;
  name: string;
  accounts: { platform: string; handle: string; status: string }[];
}

export type When = "now" | "schedule" | "queue" | "draft";

export const readyIn = (p?: Profile) => new Set(p?.accounts.filter((a) => a.status === "connected").map((a) => a.platform));

export const MODES = [
  { href: "/video", label: "Video marketing" },
  { href: "/social", label: "Social marketing" },
];

/** Switches mode on phones, where the sidebar is hidden. */
function ModeSwitch() {
  const pathname = usePathname();
  return (
    <nav aria-label="Mode" className="mb-5 grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-white/5 lg:hidden">
      {MODES.map((m) => {
        const on = pathname.startsWith(m.href);
        return (
          <Link
            key={m.href}
            href={m.href}
            aria-current={on ? "page" : undefined}
            className={`rounded-lg px-2 py-2 text-center text-sm font-semibold transition-colors ${
              on ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            {m.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function ComposerHeader({
  title, intro, profiles, profileId, onProfile,
}: {
  title: string;
  intro: string;
  profiles: Profile[];
  profileId: string;
  onProfile: (id: string) => void;
}) {
  return (
    <>
      <ModeSwitch />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h1>
          <p className="mt-1 text-slate-600 dark:text-slate-400">{intro}</p>
        </div>
        {profiles.length > 1 && (
          <div>
            <label className="label" htmlFor="profile">Profile</label>
            <select id="profile" className="input cursor-pointer" value={profileId} onChange={(e) => onProfile(e.target.value)}>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )}
      </div>
    </>
  );
}

export function NoProfile() {
  return (
    <div className="card mt-4 p-8">
      <p className="text-slate-700 dark:text-slate-300">A profile holds your social accounts. Create one to start posting.</p>
      <Link href="/users" className="btn-primary mt-4">Create a profile</Link>
    </div>
  );
}

/** One big channel button, or a way to connect it. */
export function ChannelCard({ platform: p, profile, on, onToggle }: { platform: string; profile: Profile; on: boolean; onToggle: () => void }) {
  const account = profile.accounts.find((a) => a.platform === p);
  if (account?.status !== "connected") {
    // Facebook is signed in but still needs its Page, which is picked under Users.
    const choosing = account?.status === "pending_page";
    return (
      <a
        href={choosing ? "/users" : `/api/auth/${p}?profileId=${profile.id}`}
        className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 px-4 py-4 transition-colors hover:border-brand-500 hover:bg-white dark:border-white/20 dark:hover:bg-white/5"
      >
        <PlatformIcon platform={p} size={26} className="opacity-60" />
        <span>
          <span className="block font-semibold text-slate-900 dark:text-white">{PLATFORM_MAP[p].name}</span>
          <span className="block text-sm font-medium text-brand-600 dark:text-brand-400">{choosing ? "Choose a Page" : account ? "Reconnect" : "Connect"}</span>
        </span>
      </a>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={`relative flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-4 text-left transition duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
        on
          ? "border-brand-500 bg-white dark:bg-brand-500/10"
          : "border-slate-200 bg-white/60 hover:border-slate-300 dark:border-white/10 dark:bg-white/5"
      }`}
    >
      <PlatformIcon platform={p} size={26} />
      <span className="min-w-0 pr-5">
        <span className="block font-semibold text-slate-900 dark:text-white">{PLATFORM_MAP[p].name}</span>
        <span className="block truncate text-sm text-slate-600 dark:text-slate-400">{account.handle}</span>
      </span>
      {on && (
        <span className="anim-pop absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5L20 7" /></svg>
        </span>
      )}
    </button>
  );
}

/** A row of choices where exactly one is on. */
export function Choices<T extends string>({ labelledBy, options, value, onChange }: {
  labelledBy: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-white/5">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`cursor-pointer rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${
            value === v ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950" : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const WHEN = [
  ["now", "Publish now", "Goes out when you press the button"],
  ["schedule", "Pick a time", "You choose the day and hour"],
  ["queue", "Next free slot", "Your posting times decide"],
  ["draft", "Save a draft", "Publish it later from History"],
] as const;

/** What stops a post being scheduled, said next to the button. */
export const whenProblem = (when: When, at: string) =>
  when !== "schedule" ? null : !at ? "Pick a date and time" : hasPassed(at) ? "That time has passed. Pick a later one" : null;

export const isLater = (when: When) => when === "schedule" || when === "queue";

/** Adds the chosen time to a post being sent. */
export function setWhenFields(form: FormData, when: When, at: string) {
  form.set("mode", when);
  if (when === "schedule") form.set("scheduledAt", new Date(at).toISOString());
}

export function WhenPicker({ when, onWhen, at, onAt, profileId }: {
  when: When;
  onWhen: (w: When) => void;
  at: string;
  onAt: (v: string) => void;
  profileId: string;
}) {
  const hydrated = useHydrated();
  // The slot is read with the profile it belongs to, so an old answer never shows.
  const [next, setNext] = useState<{ profileId: string; time: string | null } | null>(null);
  useEffect(() => {
    let stale = false;
    fetch(`/api/internal/queue?profileId=${encodeURIComponent(profileId)}`)
      .then((r) => r.json())
      .then((d) => {
        const free = d?.slots?.find((s: { available: boolean }) => s.available);
        if (!stale) setNext({ profileId, time: free?.time ?? null });
      })
      .catch(() => {});
    return () => { stale = true; };
  }, [profileId]);
  const slot = next?.profileId === profileId ? next.time : null;

  return (
    <section aria-labelledby="when">
      <h2 id="when" className="text-lg font-semibold text-slate-900 dark:text-white">When should it go out?</h2>
      <div role="radiogroup" aria-labelledby="when" className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {WHEN.map(([value, label, hint]) => {
          const on = when === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onWhen(value)}
              className={`flex cursor-pointer flex-col justify-start rounded-2xl border-2 px-4 py-3 text-left transition duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
                on
                  ? "border-brand-500 bg-white dark:bg-brand-500/10"
                  : "border-slate-200 bg-white/60 hover:border-slate-300 dark:border-white/10 dark:bg-white/5"
              }`}
            >
              <span className="block font-semibold text-slate-900 dark:text-white">{label}</span>
              <span className="mt-0.5 block text-sm leading-snug text-slate-600 dark:text-slate-400">
                {value === "queue" && hydrated && slot ? shortWhen(slot) : hint}
              </span>
            </button>
          );
        })}
      </div>
      {hydrated && when === "schedule" && (
        <div className="anim-reveal mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-56"><SchedulePicker value={at} onChange={onAt} /></div>
          <p className="text-sm text-slate-600 dark:text-slate-400">Your time zone: {zoneLabel()}</p>
        </div>
      )}
      {hydrated && when === "queue" && (
        <p className="anim-reveal mt-3 text-sm text-slate-700 dark:text-slate-300">
          {slot ? <>It goes out on <strong className="font-semibold text-slate-900 dark:text-white">{longWhen(slot)}</strong>, {zoneLabel()}. </> : "It takes the next opening in your posting times. "}
          <Link href="/calendar/queue" className="font-medium text-brand-600 hover:underline dark:text-brand-400">Change your posting times</Link>
        </p>
      )}
    </section>
  );
}

export function SendRow({ action, blocker, error, busy, onSend }: { action: string; blocker: string | null; error: string | null; busy: boolean; onSend: () => void }) {
  return (
    <>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-6 dark:border-white/10">
        <button type="button" className="btn-primary px-7 py-3 text-base" disabled={Boolean(blocker) || busy} onClick={onSend}>
          {busy ? "Sending…" : action}
        </button>
        {blocker && <span className="text-sm text-slate-600 dark:text-slate-400">{blocker}</span>}
      </div>
    </>
  );
}

/** Sends the form and returns the post to follow. Throws with a message to show. */
export async function sendPost(form: FormData, title: string, platforms: string[]): Promise<PostStatus> {
  const d = await fetch("/api/internal/posts", { method: "POST", body: form }).then((r) => r.json()).catch(() => null);
  if (!d?.success) throw new Error(d?.error ?? "Couldn't send the post. Try again.");
  return {
    request_id: d.requestId,
    status: d.status,
    title,
    scheduled_date: d.scheduledAt ?? null,
    created_at: new Date().toISOString(),
    results: Object.fromEntries(platforms.map((p) => [p, { status: d.status }])),
  };
}

/** What happened to a post, kept up to date until every network has answered. */
export function PostResult({ sent, noun, thumbnail, onAnother }: { sent: PostStatus; noun: string; thumbnail: React.ReactNode; onAnother: () => void }) {
  const [post, setPost] = useState(sent);
  const following = post.status === "publishing" ? post.request_id : null;
  useEffect(() => {
    if (!following) return;
    const t = setInterval(async () => {
      const d = await fetch(`/api/internal/posts?requestId=${following}`).then((r) => r.json()).catch(() => null);
      if (d?.success) setPost(d.post);
    }, 2500);
    return () => clearInterval(t);
  }, [following]);

  const entries = Object.entries(post.results);
  const live = entries.filter(([, r]) => r.status === "published").length;
  const heading =
    post.status === "scheduled" ? "Scheduled"
    : post.status === "draft" ? "Draft saved"
    : post.status === "publishing" ? `Publishing your ${noun}`
    : post.status === "published" ? `Your ${noun} is ${noun === "post" ? "live" : "posted"}`
    : post.status === "partial" ? `Posted to ${live} of ${entries.length} channels`
    : `Your ${noun} ${noun === "post" ? "didn't go out" : "wasn't posted"}`;
  const detail =
    post.status === "scheduled" && post.scheduled_date
      ? `It goes out on ${longWhen(post.scheduled_date)}, ${zoneLabel()}. Move it or cancel it from the calendar.`
    : post.status === "draft" ? "Press Publish next to it in History when you're ready."
    : post.status === "publishing" ? "Each network takes a minute or two to process it. You can leave this page; posting carries on."
    : post.status === "published" ? "Open each link to check how it looks."
    : "See the reason beside each channel. You can retry the ones that failed from History.";

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white" aria-live="polite">{heading}</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">{detail}</p>
      <div className="card mt-4 flex gap-5 p-5">
        {thumbnail}
        <ul className="min-w-0 flex-1 divide-y divide-slate-100 dark:divide-white/10">
          {entries.map(([p, r]) => (
            <li key={p} className="flex items-start gap-3 py-3.5">
              <PlatformIcon platform={p} size={24} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900 dark:text-white">{PLATFORM_MAP[p]?.name ?? p}</p>
                {r.status === "publishing" || r.status === "pending" ? (
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                    <span className="anim-sweep block h-full w-2/5 rounded-full bg-brand-500" />
                  </span>
                ) : r.error ? (
                  <p className="break-words text-sm text-red-700 dark:text-red-400">{r.error}</p>
                ) : r.url ? (
                  <a href={r.url} target="_blank" rel="noopener" className="text-sm font-medium text-brand-600 underline dark:text-brand-400">Open on {PLATFORM_MAP[p]?.name}</a>
                ) : null}
              </div>
              {(r.status === "published" || r.status === "failed") && (
                <span className={`anim-pop shrink-0 text-sm font-semibold ${
                  r.status === "published" ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"
                }`}>
                  {r.status === "published" ? "Posted" : "Failed"}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn-primary" onClick={onAnother}>{noun === "post" ? "Write another post" : `Post another ${noun}`}</button>
        <Link href={post.status === "scheduled" ? `/calendar?post=${post.request_id}` : "/history"} className="btn-secondary">
          {post.status === "scheduled" ? "See it on the calendar" : "See history"}
        </Link>
      </div>
    </div>
  );
}
