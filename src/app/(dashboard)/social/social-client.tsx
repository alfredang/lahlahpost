"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChannelCard, Choices, ComposerHeader, isLater, NoProfile, PostResult, Profile, readyIn, sendPost, SendRow, setWhenFields, When, WhenPicker, whenProblem } from "@/components/composer";
import { PlatformIcon } from "@/components/PlatformIcon";
import { photoToJpeg } from "@/lib/photo-fit";
import { graphemeLength, PLATFORM_MAP } from "@/lib/platforms";
import { MAIN_SOCIAL, SOCIAL_NETWORKS, SocialNetwork, socialMax } from "@/lib/social-copy";
import type { StoredFile } from "@/lib/upload";
import { startOfDay } from "@/lib/local-time";
import { composeCopy, PostStatus } from "@/lib/video-post";

type ImageMode = "none" | "ai" | "own";
const IMAGE_MODES = [["none", "No image"], ["ai", "AI image"], ["own", "My own image"]] as const;

type Picture =
  | { state: "none" }
  | { state: "working" }
  | { state: "done"; media: StoredFile; url: string; cropped?: boolean }
  | { state: "error"; message: string };

const NO_PICTURE: Picture = { state: "none" };

const LINK = "cursor-pointer text-sm font-medium text-brand-600 hover:underline dark:text-brand-400";

export function SocialClient({ profiles, aiImages, isAdmin, day }: { profiles: Profile[]; aiImages: boolean; isAdmin: boolean; day?: string }) {
  const pickable = (p?: Profile) => SOCIAL_NETWORKS.filter((n) => readyIn(p).has(n)) as string[];
  const [profileId, setProfileId] = useState(() => (profiles.find((p) => pickable(p).length > 0) ?? profiles[0])?.id ?? "");
  const profile = profiles.find((p) => p.id === profileId);
  const [selected, setSelected] = useState<string[]>(() => pickable(profile));

  // The main three always show. Others join once they are connected.
  const offered = SOCIAL_NETWORKS.filter((n) => (MAIN_SOCIAL as readonly string[]).includes(n) || readyIn(profile).has(n));
  const more = SOCIAL_NETWORKS.filter((n) => !offered.includes(n)).map((n) => PLATFORM_MAP[n].name);

  const [brief, setBrief] = useState("");
  const [mode, setMode] = useState<ImageMode>("none");
  const [describe, setDescribe] = useState("");
  // One picture per source, so switching between them loses nothing.
  const [made, setMade] = useState<Picture>(NO_PICTURE);
  const [own, setOwn] = useState<Picture>(NO_PICTURE);
  const picture = mode === "ai" ? made : mode === "own" ? own : NO_PICTURE;
  const job = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  const [posts, setPosts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [writer, setWriter] = useState<{ busy: boolean; note?: string; error?: string }>({ busy: false });
  const [when, setWhen] = useState<When>(() => (day ? "schedule" : "now"));
  const [scheduledAt, setScheduledAt] = useState(() => startOfDay(day));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [post, setPost] = useState<PostStatus | null>(null);

  const ownUrl = own.state === "done" ? own.url : null;
  useEffect(() => () => { if (ownUrl) URL.revokeObjectURL(ownUrl); }, [ownUrl]);

  async function makeImage(prompt: string) {
    const mine = ++job.current;
    setMade({ state: "working" });
    const d = await fetch("/api/internal/image", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt }),
    }).then((r) => r.json()).catch(() => null);
    if (mine !== job.current) return;
    setMade(d?.success ? { state: "done", media: d.media, url: d.url } : { state: "error", message: d?.error ?? "The image couldn't be made. Try again." });
  }

  async function takePhoto(file: File | undefined) {
    if (!file) return;
    setOwn({ state: "working" });
    try {
      const { blob, cropped } = await photoToJpeg(file).catch(() => {
        throw new Error(`"${file.name}" can't be opened here. Use a JPEG, PNG or WebP image.`);
      });
      const d = await fetch(`/api/internal/media/stream?name=${encodeURIComponent(file.name.replace(/\.[^.]*$/, "") + ".jpg")}`, { method: "POST", body: blob })
        .then((r) => r.json()).catch(() => null);
      if (!d?.success) throw new Error(d?.error ?? "The upload failed. Choose the image again.");
      setOwn({ state: "done", media: d.media, url: URL.createObjectURL(blob), cropped });
    } catch (e) {
      setOwn({ state: "error", message: (e as Error).message });
    }
    if (input.current) input.current.value = "";
  }

  async function write() {
    setWriter({ busy: true });
    const d = await fetch("/api/internal/social-copy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ topic: brief, networks: offered }),
    }).then((r) => r.json()).catch(() => null);
    if (!d?.success) {
      setWriter({ busy: false, error: d?.error ?? "Couldn't write it. Try again." });
      return;
    }
    // All of them come back, so a channel turned on later already has its post.
    setPosts(Object.fromEntries(Object.entries(d.copy as Record<string, { caption: string }>).map(([p, c]) => [p, c.caption])));
    setEditing(true);
    setWriter({ busy: false, note: d.note });
    if (mode === "ai" && aiImages && made.state !== "done" && made.state !== "working") {
      const prompt = describe.trim() || d.image_prompt;
      setDescribe(prompt);
      makeImage(prompt);
    }
  }

  function changeProfile(id: string) {
    setProfileId(id);
    setSelected(pickable(profiles.find((p) => p.id === id)));
  }

  const toggle = (p: string) => setSelected((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));
  const names = (list: string[]) => list.map((p) => PLATFORM_MAP[p].name).join(" and ");
  // Always in the same order, whichever was switched on first.
  const chosen: SocialNetwork[] = SOCIAL_NETWORKS.filter((n) => selected.includes(n));
  const wordless = chosen.filter((p) => !posts[p]?.trim());
  const tooLong = chosen.filter((p) => graphemeLength(posts[p] ?? "") > socialMax(p));

  // The first thing standing in the way, said next to the button.
  const blocker = !profile
    ? "Create a profile first"
    : chosen.length === 0
      ? "Choose at least one channel"
      : wordless.length
        ? wordless.length === chosen.length ? "Write your posts first" : `Write a post for ${names(wordless)}`
        : tooLong.length
          ? `Shorten the post for ${names(tooLong)}`
          : picture.state === "working"
            ? mode === "ai" ? "Making your image" : "Uploading your image"
            : mode !== "none" && picture.state !== "done"
              ? mode === "ai" ? "Make the image, or choose No image" : "Add your image, or choose No image"
              : chosen.includes("instagram") && mode === "none"
                ? "Instagram needs an image. Add one, or turn Instagram off"
                : whenProblem(when, scheduledAt)
                  ? whenProblem(when, scheduledAt)
                  : null;

  async function submit() {
    if (blocker) return;
    setSubmitting(true);
    setError(null);
    const copy = composeCopy(chosen, "", posts[chosen[0]].trim(), Object.fromEntries(chosen.map((p) => [p, posts[p].trim()])));
    const form = new FormData();
    form.set("profileId", profileId);
    form.set("type", picture.state === "done" ? "photos" : "text");
    form.set("title", copy.title);
    form.set("description", copy.description);
    form.set("overrides", JSON.stringify(copy.overrides));
    form.set("platforms", JSON.stringify(chosen));
    form.set("stagedMedia", JSON.stringify(picture.state === "done" ? [picture.media] : []));
    setWhenFields(form, when, scheduledAt);
    form.set("background", "true");
    try {
      setPost(await sendPost(form, copy.title, chosen));
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError((e as Error).message);
    }
    setSubmitting(false);
  }

  function another() {
    job.current++;
    setPost(null);
    setBrief("");
    setDescribe("");
    setMade(NO_PICTURE);
    setOwn(NO_PICTURE);
    setPosts({});
    setEditing(false);
    setWriter({ busy: false });
    setWhen("now");
    setScheduledAt("");
  }

  const image = picture.state === "done" ? picture.url : null;

  if (post) {
    return (
      <PostResult
        sent={post}
        noun="post"
        // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL
        thumbnail={image && <img src={image} alt="" className="hidden h-40 w-32 shrink-0 rounded-xl object-cover sm:block" />}
        onAnother={another}
      />
    );
  }

  const n = chosen.length;
  const action = when === "draft" ? "Save draft" : isLater(when) ? "Schedule post" : `Publish to ${n || "your"} channel${n === 1 ? "" : "s"}`;

  return (
    <div>
      <ComposerHeader
        title="Write a social post"
        intro="Say what it's about. AI writes a version for each channel, with or without an image."
        profiles={profiles}
        profileId={profileId}
        onProfile={changeProfile}
      />

      {!profile ? (
        <NoProfile />
      ) : (
        <div className="mt-4 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-8">
            <section>
              <label htmlFor="brief" className="text-lg font-semibold text-slate-900 dark:text-white">What&rsquo;s the post about?</label>
              <textarea
                id="brief"
                rows={4}
                className="input mt-3 text-base"
                placeholder="Our new weekend pottery class for beginners starts on 6 February. Eight places, clay and firing included."
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
              />
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Put in the facts you want mentioned: dates, prices, links. AI won&rsquo;t add its own.</p>
            </section>

            <section aria-labelledby="channels">
              <h2 id="channels" className="text-lg font-semibold text-slate-900 dark:text-white">Where should it go?</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {offered.map((p) => (
                  <ChannelCard key={p} platform={p} profile={profile} on={selected.includes(p)} onToggle={() => toggle(p)} />
                ))}
              </div>
              {more.length > 0 && (
                <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">
                  You can also post to {new Intl.ListFormat("en-GB", { type: "conjunction" }).format(more)}.{" "}
                  <Link href="/users" className={LINK}>Connect {more.length === 1 ? "it" : "them"} under Users</Link>
                </p>
              )}
            </section>

            <section aria-labelledby="image">
              <h2 id="image" className="text-lg font-semibold text-slate-900 dark:text-white">Image</h2>
              <div className="mt-3"><Choices labelledBy="image" options={IMAGE_MODES} value={mode} onChange={setMode} /></div>

              {mode === "ai" && !aiImages && (
                <p className="anim-reveal mt-3 text-sm text-slate-700 dark:text-slate-300">
                  AI images aren&rsquo;t set up on this server yet.{" "}
                  {isAdmin ? <Link href="/settings#ai" className={LINK}>Add an OpenAI key in Instance Settings</Link> : "Add your own image, or post without one."}
                </p>
              )}
              {mode === "ai" && aiImages && (
                <div className="anim-reveal mt-3">
                  <label className="label" htmlFor="describe">What should it show?</label>
                  <textarea
                    id="describe"
                    rows={2}
                    maxLength={2000}
                    className="input text-base"
                    placeholder="Leave empty and AI picks something that fits your post"
                    value={describe}
                    onChange={(e) => setDescribe(e.target.value)}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button type="button" className="btn-secondary" disabled={!describe.trim() || made.state === "working"} onClick={() => makeImage(describe.trim())}>
                      {made.state === "working" ? "Making your image…" : made.state === "done" ? "Make another" : "Make the image"}
                    </button>
                    <span className="text-sm text-slate-600 dark:text-slate-400" role="status">
                      {made.state === "working" ? "This can take a minute." : made.state === "done" ? "Check it before you post." : ""}
                    </span>
                  </div>
                </div>
              )}
              {mode === "own" && (
                <div className="anim-reveal mt-3">
                  <input ref={input} id="photo" type="file" accept="image/*" className="peer sr-only" onChange={(e) => takePhoto(e.target.files?.[0])} />
                  <label
                    htmlFor="photo"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); takePhoto(e.dataTransfer.files[0]); }}
                    className="btn-secondary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500"
                  >
                    {own.state === "working" ? "Uploading…" : own.state === "done" ? "Choose another image" : "Choose an image"}
                  </label>
                  {own.state === "done" && own.cropped && (
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Cropped to a shape Instagram accepts. The preview shows what gets posted.</p>
                  )}
                </div>
              )}
              {picture.state === "error" && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">{picture.message}</p>}
            </section>

            <section aria-label="Your posts" className="space-y-4">
              {writer.error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{writer.error}</p>}
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" className={editing ? "btn-secondary" : "btn-primary"} disabled={writer.busy || !brief.trim()} onClick={write}>
                  {writer.busy ? "Writing…" : editing ? "Write again and replace" : "Write my posts"}
                </button>
                {!editing && <button type="button" className={LINK} onClick={() => setEditing(true)}>I&rsquo;ll write them myself</button>}
              </div>
              {writer.note && <p role="status" className="text-sm text-slate-700 dark:text-slate-300">{writer.note}</p>}
              {editing && chosen.map((p) => {
                const max = socialMax(p);
                const length = graphemeLength(posts[p] ?? "");
                return (
                  <div key={p} className="anim-reveal">
                    <div className="flex items-baseline justify-between">
                      <label className="label flex items-center gap-2" htmlFor={`post-${p}`}>
                        <PlatformIcon platform={p} size={15} /> {PLATFORM_MAP[p].name} {p === "instagram" ? "caption" : "post"}
                      </label>
                      <span className={`text-xs tabular-nums ${length > max ? "font-semibold text-red-700 dark:text-red-400" : "text-slate-600 dark:text-slate-400"}`}>
                        {length.toLocaleString()} of {max.toLocaleString()}
                      </span>
                    </div>
                    <textarea id={`post-${p}`} rows={6} className="input text-base" value={posts[p] ?? ""} onChange={(e) => setPosts((o) => ({ ...o, [p]: e.target.value }))} />
                  </div>
                );
              })}
            </section>

            <WhenPicker when={when} onWhen={setWhen} at={scheduledAt} onAt={setScheduledAt} profileId={profileId} />
            <SendRow action={action} blocker={blocker} error={error} busy={submitting} onSend={submit} />
          </div>

          <Preview
            platforms={chosen}
            posts={posts}
            image={image}
            working={picture.state === "working"}
            handles={Object.fromEntries(profile.accounts.map((a) => [a.platform, a.handle]))}
          />
        </div>
      )}
    </div>
  );
}

// ── Preview: the post as each feed lays it out ───────────────────────────────

function Preview({ platforms, posts, image, working, handles }: {
  platforms: string[];
  posts: Record<string, string>;
  image: string | null;
  working: boolean;
  handles: Record<string, string>;
}) {
  const [pick, setPick] = useState("facebook");
  const tab = platforms.includes(pick) ? pick : platforms[0] ?? "facebook";
  const words = posts[tab]?.trim();
  const body = (
    <p className={`whitespace-pre-line break-words px-4 text-sm leading-relaxed ${words ? "text-slate-800 dark:text-slate-200" : "text-slate-600 dark:text-slate-400"}`}>
      {words || "Your post shows here once it's written"}
    </p>
  );
  const frame = image ? (
    // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL
    <img src={image} alt="The image that goes with your post" className="block w-full" />
  ) : working ? (
    <div className="flex aspect-[4/5] items-center justify-center bg-slate-100 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">
      <span className="block h-1.5 w-1/2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><span className="anim-sweep block h-full w-2/5 rounded-full bg-brand-500" /></span>
    </div>
  ) : null;
  return (
    <aside className="lg:sticky lg:top-8" aria-label="Preview">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Preview</h2>
        <div className="flex gap-1">
          {platforms.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={tab === p}
              aria-label={`Preview on ${PLATFORM_MAP[p].name}`}
              onClick={() => setPick(p)}
              className={`cursor-pointer rounded-lg p-1.5 transition-colors ${tab === p ? "bg-white shadow-sm dark:bg-white/15" : "opacity-50 hover:opacity-100"}`}
            >
              <PlatformIcon platform={p} size={18} />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white pb-4 shadow-[0_24px_48px_-24px_rgba(92,38,17,0.35)] dark:border-white/10 dark:bg-slate-900">
        <div className="flex items-center gap-3 p-4">
          <PlatformIcon platform={tab} size={30} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{handles[tab] ?? "Your account"}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">{PLATFORM_MAP[tab].name}</p>
          </div>
        </div>
        {/* Instagram puts the picture first; the others put the words first. */}
        {tab === "instagram" ? <>{frame}<div className={frame ? "pt-3" : ""}>{body}</div></> : <>{body}{frame && <div className="mt-3">{frame}</div>}</>}
      </div>
    </aside>
  );
}
