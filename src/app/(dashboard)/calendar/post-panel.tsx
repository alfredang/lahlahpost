"use client";

import { useEffect, useState } from "react";
import { PlatformIcon } from "@/components/PlatformIcon";
import { SchedulePicker } from "@/components/SchedulePicker";
import { Sheet } from "@/components/Sheet";
import { StatusBadge } from "@/components/StatusBadge";
import { hasPassed, longWhen, pickerValue, zoneLabel } from "@/lib/local-time";
import { PLATFORM_MAP } from "@/lib/platforms";
import type { PostDetail } from "@/lib/video-post";

const name = (p: string) => PLATFORM_MAP[p]?.name ?? p;
const names = (list: string[]) => new Intl.ListFormat("en-GB", { type: "conjunction" }).format(list.map(name));
const sameMinute = (iso: string | null, value: string) => Boolean(iso) && pickerValue(iso!) === value;

const load = (requestId: string): Promise<PostDetail | null> =>
  fetch(`/api/internal/posts?requestId=${encodeURIComponent(requestId)}&detail=1`)
    .then((r) => r.json())
    .then((d) => (d.success ? d.post : null));

/** One post from the calendar: its words, every network's status, and what can still be changed. */
export function PostPanel({ requestId, onClose, onChanged }: {
  requestId: string;
  onClose: () => void;
  /** The calendar is out of date. With a message, the post is gone and the panel closes. */
  onChanged: (message?: string) => void;
}) {
  const [post, setPost] = useState<PostDetail | null>(null);
  const [at, setAt] = useState("");
  const [asking, setAsking] = useState<"now" | "cancel" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    load(requestId)
      .then((p) => {
        if (stale) return;
        if (!p) return setError("This post can't be found. It may have been deleted.");
        setPost(p);
        if (p.scheduled_date) setAt(pickerValue(p.scheduled_date));
      })
      .catch(() => { if (!stale) setError("Couldn't open this post. Check your connection and try again."); });
    return () => { stale = true; };
  }, [requestId]);

  const publishing = post?.status === "publishing";
  useEffect(() => {
    if (!publishing) return;
    const t = setInterval(async () => {
      const p = await load(requestId).catch(() => null);
      if (!p) return;
      setPost(p);
      if (p.status !== "publishing") onChanged();
    }, 2500);
    return () => clearInterval(t);
  }, [publishing, requestId, onChanged]);

  async function change(action: "reschedule" | "publish-now" | "cancel" | "retry", body: object = {}) {
    setBusy(true);
    setError(null);
    setNote(null);
    const d = await fetch("/api/internal/posts", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requestId, action, ...body }),
    }).then((r) => r.json()).catch(() => null);
    setBusy(false);
    setAsking(null);
    if (action === "cancel" && d?.success) return onChanged("Cancelled. That post won't go out.");
    if (!d?.success) setError(d?.error ?? "That didn't work. Check your connection and try again.");
    else if (action === "reschedule") setNote(`Moved to ${longWhen(d.scheduledAt)}.`);
    const fresh = await load(requestId).catch(() => null);
    if (fresh) setPost(fresh);
    onChanged();
  }

  const entries = Object.entries(post?.results ?? {});
  // Networks that got the same words share one block.
  const words = new Map<string, string[]>();
  for (const [p, text] of Object.entries(post?.words ?? {})) words.set(text, [...(words.get(text) ?? []), p]);
  const waiting = post?.status === "scheduled";

  return (
    <Sheet side label={post?.title || "Post"} onClose={onClose}>
      {!post ? (
        <p className="pr-10 text-slate-600 dark:text-slate-400" role="status">{error ?? "Opening…"}</p>
      ) : (
        <>
          <div className="pr-10">
            <StatusBadge status={post.status} />
            <h2 className="mt-1 break-words text-2xl font-bold leading-tight tracking-tight">{post.title || "Untitled post"}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {waiting && post.scheduled_date ? `Goes out on ${longWhen(post.scheduled_date)}` : post.scheduled_date ? `Was due on ${longWhen(post.scheduled_date)}` : `Created on ${longWhen(post.created_at)}`}, from {post.profile}
            </p>
          </div>

          <ul className="mt-5 divide-y divide-slate-200 border-y border-slate-200 dark:divide-white/10 dark:border-white/10">
            {entries.map(([p, r]) => (
              <li key={p} className="flex items-start gap-3 py-3">
                <PlatformIcon platform={p} size={22} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{name(p)}</p>
                  {r.published_at && <p className="text-sm text-slate-600 dark:text-slate-400">{longWhen(r.published_at)}</p>}
                  {r.url && (
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="break-all text-sm font-medium text-brand-600 underline dark:text-brand-400">{r.url.replace(/^https?:\/\/(www\.)?/, "")}</a>
                  )}
                  {r.error && <p className="break-words text-sm text-red-700 dark:text-red-400">{r.error}</p>}
                </div>
                <StatusBadge status={waiting ? "scheduled" : r.status} />
              </li>
            ))}
          </ul>

          <div className="mt-5 space-y-4">
            {[...words].map(([text, platforms]) => (
              <div key={platforms.join()}>
                <h3 className="text-sm font-semibold">{words.size > 1 ? names(platforms) : "Caption"}</h3>
                <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-slate-700 dark:text-slate-300">{text || "No words"}</p>
              </div>
            ))}
          </div>

          {error && <p role="alert" className="mt-5 text-sm text-red-700 dark:text-red-400">{error}</p>}
          {note && <p role="status" className="mt-5 text-sm font-semibold text-green-700 dark:text-green-400">{note}</p>}

          {waiting && !asking && (
            <div className="mt-5 border-t border-slate-200 pt-5 dark:border-white/10">
              <h3 className="text-sm font-semibold">Change the time</h3>
              <div className="mt-2 flex flex-wrap items-start gap-2">
                <div className="min-w-48 flex-1"><SchedulePicker value={at} onChange={(v) => { setAt(v); setNote(null); }} /></div>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busy || !at || sameMinute(post.scheduled_date, at) || hasPassed(at)}
                  onClick={() => change("reschedule", { scheduledAt: new Date(at).toISOString() })}
                >
                  {busy ? "Saving…" : "Save time"}
                </button>
              </div>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                {at && hasPassed(at) ? "That time has passed. Pick a later one." : `Your time zone: ${zoneLabel()}`}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => setAsking("now")}>Post it now</button>
                <button type="button" className="btn-secondary text-red-700 dark:text-red-400" disabled={busy} onClick={() => setAsking("cancel")}>Cancel post</button>
              </div>
            </div>
          )}
          {waiting && asking && (
            <div role="alertdialog" aria-label={asking === "now" ? "Post it now?" : "Cancel this post?"} className="anim-reveal mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
              <p className="font-semibold">{asking === "now" ? "Post it now?" : "Cancel this post?"}</p>
              <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                {asking === "now"
                  ? `It goes to ${names(entries.map(([p]) => p))} straight away.`
                  : "It won't go out, and the post is deleted. You can't undo this."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {asking === "now" ? (
                  <button type="button" autoFocus className="btn-primary" disabled={busy} onClick={() => change("publish-now")}>{busy ? "Sending…" : "Yes, post it"}</button>
                ) : (
                  <button type="button" className="inline-flex cursor-pointer items-center rounded-xl bg-red-700 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-red-800 disabled:opacity-60" disabled={busy} onClick={() => change("cancel")}>{busy ? "Cancelling…" : "Yes, cancel it"}</button>
                )}
                <button type="button" autoFocus={asking === "cancel"} className="btn-secondary" disabled={busy} onClick={() => setAsking(null)}>Keep it scheduled</button>
              </div>
            </div>
          )}
          {(post.status === "failed" || post.status === "partial") && (
            <div className="mt-5 border-t border-slate-200 pt-5 dark:border-white/10">
              <button type="button" className="btn-primary" disabled={busy} onClick={() => change("retry", { background: true })}>{busy ? "Sending…" : "Try the failed ones again"}</button>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Fix the reason above first. Networks that worked aren&rsquo;t sent again.</p>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}
