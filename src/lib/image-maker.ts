// Makes one picture for a social post with OpenAI and stores it in uploads/,
// ready to post like any other file.

import { createHash } from "crypto";
import { writeFile } from "fs/promises";
import { takeDaily } from "./daily-cap";
import { signMediaPath } from "./media-url";
import { getSetting } from "./settings";
import { ensureUploadDir, newUploadKey, sniffMediaKind, StoredFile, uploadPath } from "./upload";

const MODEL = "gpt-image-2.6-flare";
// 4:5 is the tallest shape Instagram takes; Facebook and LinkedIn show it whole.
const SIZE = "1024x1280";
const DAILY_LIMIT = 20;

/** Something the person can act on; the message is shown as it is. */
export class ImageError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function imagesReady(): Promise<boolean> {
  return Boolean(await getSetting("OPENAI_API_KEY"));
}

export async function makeImage(accountId: string, description: string): Promise<{ media: StoredFile; url: string }> {
  const apiKey = await getSetting("OPENAI_API_KEY");
  if (!apiKey) throw new ImageError("AI images aren't set up on this server yet. Add your own image, or post without one.", 503);
  if (!takeDaily("image", accountId, DAILY_LIMIT)) {
    throw new ImageError(`You've made today's ${DAILY_LIMIT} AI images. Add your own image, or try again tomorrow.`, 429);
  }

  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  let res: Response;
  let body: { data?: { b64_json?: string }[]; error?: { code?: string; message?: string } };
  try {
    res = await fetch(`${base}/images/generations`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        prompt:
          `${description}\n\nThis picture goes with a business's social media post. One clear subject, simple composition. ` +
          "No logos, watermarks or brand names, and no lettering unless it is asked for above.",
        size: SIZE,
        quality: "medium",
        complexity: "medium",
        output_format: "jpeg",
        output_compression: 90,
        // Lets OpenAI act on one misusing account without learning who it is.
        safety_identifier: createHash("sha256").update(accountId).digest("hex"),
      }),
      signal: AbortSignal.timeout(90_000),
    });
    body = await res.json();
  } catch (err) {
    console.error("[image-maker] no answer:", (err as Error).message);
    throw new ImageError("The image took too long. Try again.", 504);
  }
  if (!res.ok) {
    console.error("[image-maker]", res.status, body.error?.code, body.error?.message);
    if (body.error?.code === "moderation_blocked") {
      throw new ImageError("The image service won't make that picture. Describe something else.", 422);
    }
    throw new ImageError("The image couldn't be made. Try again in a moment, or add your own.", 502);
  }

  const bytes = Buffer.from(body.data?.[0]?.b64_json ?? "", "base64");
  if (sniffMediaKind(bytes) !== "image/jpeg") throw new ImageError("The image came back damaged. Try again.", 502);
  await ensureUploadDir();
  const key = newUploadKey("jpg");
  await writeFile(uploadPath(key), bytes);
  return {
    media: { path: key, name: "ai-image.jpg", size: bytes.length, mime: "image/jpeg" },
    url: `/api/media/${signMediaPath(key)}`,
  };
}
