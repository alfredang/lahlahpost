import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/internal-auth";
import { SOCIAL_NETWORKS } from "@/lib/social-copy";
import { writeSocial } from "@/lib/social-writer";

// POST { topic, networks? } — a post for each network, for the Social marketing
// page and the phone apps. Without networks: Facebook, LinkedIn and Instagram.
export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const body = await req.json().catch(() => ({}));
  const topic = typeof body.topic === "string" ? body.topic.trim().slice(0, 5000) : "";
  if (!topic) return NextResponse.json({ success: false, error: "Say what the post is about first" }, { status: 400 });
  const networks = Array.isArray(body.networks) ? SOCIAL_NETWORKS.filter((n) => body.networks.includes(n)) : [];
  return NextResponse.json({ success: true, ...(await writeSocial(auth, { topic, networks })) });
}
