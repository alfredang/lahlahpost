import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey } from "@/lib/apikey";
import { intoNextSlot } from "@/lib/schedule";

// POST /api/uploadposts/add_to_queue — { request_id } (a draft/scheduled post) → auto-schedule to next slot
export async function POST(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  if (!body.request_id) {
    return NextResponse.json({ success: false, error: "Provide request_id" }, { status: 400 });
  }
  const post = await db.post.findFirst({
    where: { requestId: body.request_id, profile: { accountId: auth.accountId } },
  });
  if (!post) return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
  // Conditional, so a post the scheduler has just taken isn't lined up again.
  const slot = await intoNextSlot(post.profileId, async (at) => {
    const { count } = await db.post.updateMany({
      where: { id: post.id, status: { in: ["draft", "scheduled", "queued"] } },
      data: { status: "scheduled", scheduledAt: at },
    });
    return count === 1 ? at : null;
  });
  if (!slot) {
    return NextResponse.json({ success: false, error: "Post is already published or publishing" }, { status: 409 });
  }
  return NextResponse.json({ success: true, request_id: post.requestId, scheduled_date: slot.toISOString() });
}
