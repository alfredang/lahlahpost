import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/internal-auth";
import { saveUploadedFile, sanitizeStoredMedia, StoredFile } from "@/lib/upload";
import { claimRetry, createPost, publishPost, PlatformContent } from "@/lib/publish";
import { cancelScheduled, claimPost, futureDate, intoNextSlot, reschedulePost, ScheduleError } from "@/lib/schedule";
import { PostType, PLATFORM_MAP } from "@/lib/platforms";
import { PublishOptions, sanitizeOptionsMap } from "@/lib/publish-options";
import { describePost, PostDetail } from "@/lib/video-post";

const POST_TYPES = new Set(["text", "photos", "video"]);

// GET ?requestId= — per-platform progress, polled by the Video page. Add
// &detail=1 for the words as well, which the calendar shows.
// Without it, the 30 most recent posts.
export async function GET(req: NextRequest) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  if (!req.nextUrl.searchParams.has("requestId")) {
    const posts = await db.post.findMany({
      where: { profile: { accountId: auth } },
      include: { targets: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return NextResponse.json({ success: true, posts: posts.map(describePost) });
  }
  const post = await db.post.findFirst({
    where: { requestId: req.nextUrl.searchParams.get("requestId") ?? "", profile: { accountId: auth } },
    include: { targets: true, profile: true },
  });
  if (!post) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  if (!req.nextUrl.searchParams.has("detail")) return NextResponse.json({ success: true, post: describePost(post) });
  const detail: PostDetail = {
    ...describePost(post),
    type: post.type,
    profile: post.profile.name,
    words: Object.fromEntries(post.targets.map((t) => [t.platform, [t.adaptedTitle, t.adaptedBody].filter(Boolean).join("\n\n")])),
  };
  return NextResponse.json({ success: true, post: detail });
}

// POST — create a post from the dashboard Upload and Video pages (multipart)
export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;

  const form = await req.formData();
  const profileId = String(form.get("profileId") ?? "");
  const profile = await db.profile.findFirst({ where: { id: profileId, accountId: auth } });
  if (!profile) return NextResponse.json({ success: false, error: "Profile not found" }, { status: 404 });

  const type = String(form.get("type") ?? "text") as PostType;
  const platforms = JSON.parse(String(form.get("platforms") ?? "[]")) as string[];
  if (platforms.length === 0) {
    return NextResponse.json({ success: false, error: "Select at least one platform" }, { status: 400 });
  }
  const overrides = JSON.parse(String(form.get("overrides") ?? "{}"));
  const mode = String(form.get("mode") ?? "now"); // now|schedule|queue|draft

  const media: StoredFile[] = [];
  for (const item of form.getAll("media")) {
    if (item instanceof File && item.size > 0) media.push(await saveUploadedFile(item));
  }
  // Files already streamed to /api/internal/media/stream, and per-platform
  // visibility settings.
  let options: Record<string, PublishOptions> = {};
  try {
    media.push(...sanitizeStoredMedia(JSON.parse(String(form.get("stagedMedia") ?? "[]"))));
    options = sanitizeOptionsMap(platforms, JSON.parse(String(form.get("options") ?? "{}")));
  } catch (err) {
    const error = err instanceof SyntaxError || !(err instanceof Error) ? "Invalid post settings" : err.message;
    return NextResponse.json({ success: false, error }, { status: 400 });
  }
  // Media URLs mode
  const mediaUrls = JSON.parse(String(form.get("mediaUrls") ?? "[]")) as string[];
  for (const url of mediaUrls) {
    media.push({ path: "", name: url, size: 0, mime: "url" });
  }
  // Per-platform content overrides: { platform: { type, media: StoredFile[] } }.
  // Media here is already-staged StoredFile refs (via /api/internal/media) or URL
  // stubs — sanitized the same way as the base media.
  const perPlatform: Record<string, PlatformContent> = {};
  let rawPerPlatform: Record<string, { type?: string; media?: unknown }> = {};
  try {
    rawPerPlatform = JSON.parse(String(form.get("perPlatform") ?? "{}"));
  } catch {
    return NextResponse.json({ success: false, error: "Invalid perPlatform payload" }, { status: 400 });
  }
  for (const [platform, pc] of Object.entries(rawPerPlatform)) {
    if (!platforms.includes(platform)) continue;
    const t = (POST_TYPES.has(String(pc.type)) ? String(pc.type) : type) as PostType;
    const m = sanitizeStoredMedia(pc.media);
    const def = PLATFORM_MAP[platform];
    if (!def?.supports.includes(t)) {
      return NextResponse.json(
        { success: false, error: `${def?.name ?? platform} can't publish ${t} posts` },
        { status: 400 }
      );
    }
    if (t !== "text" && m.length === 0) {
      return NextResponse.json(
        { success: false, error: `${def.name} is a ${t} post but has no media` },
        { status: 400 }
      );
    }
    perPlatform[platform] = { type: t, media: m };
  }

  // Validate base content for any platform WITHOUT an override.
  for (const platform of platforms) {
    if (perPlatform[platform]) continue;
    const def = PLATFORM_MAP[platform];
    if (def && !def.supports.includes(type)) {
      return NextResponse.json(
        { success: false, error: `${def.name} can't publish ${type} posts — give it its own content` },
        { status: 400 }
      );
    }
    if (type !== "text" && media.length === 0) {
      return NextResponse.json(
        { success: false, error: `A ${type} post needs at least one media file` },
        { status: 400 }
      );
    }
  }

  let scheduledAt: Date | null = null;
  if (mode === "schedule") {
    try {
      scheduledAt = futureDate(form.get("scheduledAt"));
    } catch {
      return NextResponse.json({ success: false, error: "Pick a date and time in the future" }, { status: 400 });
    }
  }

  const save = (at: Date | null) => createPost({
    profileId: profile.id,
    type,
    title: String(form.get("title") ?? ""),
    description: String(form.get("description") ?? ""),
    firstComment: String(form.get("firstComment") ?? ""),
    overrides,
    platforms,
    media,
    perPlatform,
    options,
    scheduledAt: at,
    source: "manual",
    draft: mode === "draft",
  });
  const { post } = mode === "queue" ? await intoNextSlot(profile.id, save) : await save(scheduledAt);

  // background=true returns at once and leaves the caller to poll GET, instead
  // of holding a request open for minutes while every network processes a video.
  if (mode === "now" && form.get("background") === "true") {
    after(() => publishPost(post.id).catch((err) => console.error("[posts] background publish failed:", err)));
    return NextResponse.json({ success: true, requestId: post.requestId, status: "publishing" });
  }
  if (mode === "now") {
    const result = await publishPost(post.id);
    return NextResponse.json({ success: true, requestId: post.requestId, ...result });
  }
  return NextResponse.json({
    success: true,
    requestId: post.requestId,
    status: post.status,
    scheduledAt: post.scheduledAt?.toISOString() ?? null,
  });
}

// The dashboard names a post by id; the phone apps only know its request id.
const ownPost = (accountId: string, id: unknown, requestId: unknown) =>
  db.post.findFirst({
    where: {
      profile: { accountId },
      ...(typeof requestId === "string" && requestId ? { requestId } : { id: typeof id === "string" ? id : "" }),
    },
  });

// PATCH — { postId | requestId, action, ... }
//   retry        background?: true answers at once
//   publish-now  a draft or a scheduled post
//   reschedule   scheduledAt: ISO time in the future
//   cancel       deletes a post that is still waiting
export async function PATCH(req: NextRequest) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const post = await ownPost(auth, body.postId, body.requestId);
  if (!post) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });

  const gone = () => NextResponse.json({ success: false, error: "This post is no longer scheduled. It may have just gone out." }, { status: 409 });

  if (body.action === "retry") {
    // Claimed first, so two taps can't send it twice.
    if (!(await claimRetry(post.id))) {
      return NextResponse.json({ success: false, error: "There is nothing to retry on this post" }, { status: 409 });
    }
    if (body.background === true) {
      after(() => publishPost(post.id).catch((err) => console.error("[posts] retry failed:", err)));
      return NextResponse.json({ success: true, requestId: post.requestId, status: "publishing" });
    }
    const result = await publishPost(post.id);
    return NextResponse.json({ success: true, ...result });
  }
  if (body.action === "publish-now") {
    // Claim it first, so a double click or the scheduler can't post it twice. A
    // post that had a later time moves to now, where the calendar should show it.
    if (!(await claimPost(post.id, ["draft", "scheduled"], post.scheduledAt ? { scheduledAt: new Date() } : {}))) {
      return NextResponse.json({ success: false, error: "This post is already publishing or published" }, { status: 409 });
    }
    after(() => publishPost(post.id).catch((err) => console.error("[posts] draft publish failed:", err)));
    return NextResponse.json({ success: true, requestId: post.requestId, status: "publishing" });
  }
  if (body.action === "reschedule") {
    let at: Date;
    try {
      at = futureDate(body.scheduledAt, { field: "scheduledAt", offset: true });
    } catch (err) {
      if (!(err instanceof ScheduleError)) throw err;
      return NextResponse.json({ success: false, error: "Pick a date and time in the future" }, { status: 400 });
    }
    if (!(await reschedulePost(post.id, at))) return gone();
    return NextResponse.json({ success: true, requestId: post.requestId, status: "scheduled", scheduledAt: at.toISOString() });
  }
  if (body.action === "cancel") {
    if (!(await cancelScheduled(post.id))) return gone();
    return NextResponse.json({ success: true, requestId: post.requestId, cancelled: true });
  }
  return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
}

// DELETE ?id= or ?requestId= — delete a post
export async function DELETE(req: NextRequest) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;

  const q = req.nextUrl.searchParams;
  const post = await ownPost(auth, q.get("id"), q.get("requestId"));
  if (!post) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  await db.post.delete({ where: { id: post.id } });
  return NextResponse.json({ success: true });
}
