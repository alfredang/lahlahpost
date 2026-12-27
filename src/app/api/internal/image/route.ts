import { NextRequest, NextResponse } from "next/server";
import { ImageError, imagesReady, makeImage } from "@/lib/image-maker";
import { requireSession } from "@/lib/internal-auth";

// GET — whether this server can make pictures.
export async function GET() {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ success: true, ready: await imagesReady() });
}

// POST { prompt } — one picture for a social post. `media` goes into
// stagedMedia when posting; `url` shows it and stops working after a day.
export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const body = await req.json().catch(() => ({}));
  const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 2000) : "";
  if (!prompt) return NextResponse.json({ success: false, error: "Describe the image first" }, { status: 400 });
  try {
    return NextResponse.json({ success: true, ...(await makeImage(auth, prompt)) });
  } catch (err) {
    if (err instanceof ImageError) return NextResponse.json({ success: false, error: err.message }, { status: err.status });
    throw err;
  }
}
