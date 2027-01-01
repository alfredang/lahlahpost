import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey } from "@/lib/apikey";
import { cancelScheduled, futureDate, intoNextSlot, reschedulePost, ScheduleError } from "@/lib/schedule";

// GET /api/uploadposts/schedule — list scheduled posts
export async function GET(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (auth instanceof NextResponse) return auth;

  const posts = await db.post.findMany({
    where: { profile: { accountId: auth.accountId }, status: "scheduled" },
    include: { targets: true, profile: true },
    orderBy: { scheduledAt: "asc" },
  });
  return NextResponse.json({
    success: true,
    scheduled: posts.map((p) => ({
      request_id: p.requestId,
      user: p.profile.name,
      title: p.title,
      type: p.type,
      scheduled_date: p.scheduledAt?.toISOString(),
      platforms: p.targets.map((t) => t.platform),
    })),
  });
}

const gone = () =>
  NextResponse.json({ success: false, error: "This post is no longer scheduled. It may have just gone out." }, { status: 409 });

// PATCH /api/uploadposts/schedule — { request_id, scheduled_date } or
// { request_id, use_next_slot: true } for the profile's next free queue slot
export async function PATCH(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const { request_id, scheduled_date } = body;
  const queue = body.use_next_slot === true;
  if (typeof request_id !== "string" || !request_id || (!scheduled_date && !queue)) {
    return NextResponse.json({ success: false, error: "Provide request_id and scheduled_date, or request_id and use_next_slot" }, { status: 400 });
  }
  if (scheduled_date && queue) {
    return NextResponse.json({ success: false, error: 'Use either "scheduled_date" or "use_next_slot", not both' }, { status: 400 });
  }
  let date: Date | null = null;
  try {
    if (!queue) date = futureDate(scheduled_date);
  } catch (err) {
    if (!(err instanceof ScheduleError)) throw err;
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
  const post = await db.post.findFirst({
    where: { requestId: request_id, profile: { accountId: auth.accountId }, status: "scheduled" },
  });
  if (!post) return NextResponse.json({ success: false, error: "Scheduled post not found" }, { status: 404 });

  const move = async (at: Date) => ((await reschedulePost(post.id, at)) ? at : null);
  const at = date ? await move(date) : await intoNextSlot(post.profileId, move);
  if (!at) return gone();
  return NextResponse.json({ success: true, request_id, scheduled_date: at.toISOString() });
}

// DELETE /api/uploadposts/schedule?request_id=...
export async function DELETE(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (auth instanceof NextResponse) return auth;

  const requestId = req.nextUrl.searchParams.get("request_id");
  if (!requestId) return NextResponse.json({ success: false, error: "Missing request_id" }, { status: 400 });

  const post = await db.post.findFirst({
    where: { requestId, profile: { accountId: auth.accountId }, status: "scheduled" },
  });
  if (!post) return NextResponse.json({ success: false, error: "Scheduled post not found" }, { status: 404 });

  if (!(await cancelScheduled(post.id))) return gone();
  return NextResponse.json({ success: true, message: "Scheduled post cancelled" });
}
