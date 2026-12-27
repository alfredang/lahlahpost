import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey } from "@/lib/apikey";
import { freeYearEnds, planFor } from "@/lib/plans";
import { uploadsUsedThisCycle } from "@/lib/usage";

// GET /api/uploadposts/me — validate key, return account + plan info
export async function GET(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (auth instanceof NextResponse) return auth;

  const account = await db.account.findUnique({
    where: { id: auth.accountId },
    include: { profiles: { select: { name: true } } },
  });
  if (!account) return NextResponse.json({ success: false, error: "Account not found" }, { status: 404 });
  const plan = planFor(account);

  const uploadsThisMonth = await uploadsUsedThisCycle(account.id);

  return NextResponse.json({
    success: true,
    email: account.email,
    plan: plan.id,
    plan_free_until: freeYearEnds(account)?.toISOString() ?? null,
    limits: {
      profiles: plan.profiles,
      uploads_per_month: plan.uploadsPerMonth,
      ffmpeg_minutes: plan.ffmpegMinutes,
    },
    usage: { uploads_this_month: uploadsThisMonth },
    profiles: account.profiles.map((p) => p.name),
  });
}
