import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { authenticateApiKey, logApiRequest } from "@/lib/apikey";

// Opens accounts for learners on a course, for the training management system.
// The key must belong to an administrator. Nobody is emailed, nothing about an
// account that exists is changed, and the answer carries counts only, so the
// route can't be used to read who has an account beyond how many.

const MAX_LEARNERS = 200;
const PER_MINUTE = 30;
// The same test registration uses.
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// In memory: the app runs as one process, and a restart only resets the minute.
const recent = new Map<string, number[]>();
function tooFast(keyId: string): boolean {
  const since = Date.now() - 60_000;
  const calls = (recent.get(keyId) ?? []).filter((t) => t > since);
  if (calls.length >= PER_MINUTE) return true;
  recent.set(keyId, [...calls, Date.now()]);
  return false;
}

async function authenticate(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (auth instanceof NextResponse) return auth;
  const account = await db.account.findUnique({ where: { id: auth.accountId }, select: { role: true } });
  if (account?.role !== "admin") {
    return NextResponse.json({ success: false, error: "This key's account is not an administrator" }, { status: 403 });
  }
  if (tooFast(auth.apiKeyId)) {
    return NextResponse.json(
      { success: false, error: `At most ${PER_MINUTE} requests a minute. Send up to ${MAX_LEARNERS} learners in one.` },
      { status: 429, headers: { "retry-after": "60" } }
    );
  }
  return auth;
}

// GET — connection test
export async function GET(req: NextRequest) {
  const auth = await authenticate(req);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ success: true });
}

// POST — { learners: [{ email, name? }], source? }
export async function POST(req: NextRequest) {
  const auth = await authenticate(req);
  if (auth instanceof NextResponse) return auth;

  const respond = async (body: object, status: number) => {
    await logApiRequest(auth.accountId, req, status);
    return NextResponse.json(body, { status });
  };

  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.learners) || body.learners.length === 0) {
    return respond({ success: false, error: 'Send { "learners": [{ "email", "name" }] }' }, 400);
  }
  if (body.learners.length > MAX_LEARNERS) {
    return respond({ success: false, error: `At most ${MAX_LEARNERS} learners in one request` }, 400);
  }

  const wanted = new Map<string, string | null>();
  const invalid: string[] = [];
  for (const row of body.learners) {
    const raw = typeof row?.email === "string" ? row.email : "";
    const email = raw.trim().toLowerCase();
    if (email.length > 254 || email.includes("\0") || !EMAIL.test(email)) {
      invalid.push(raw.slice(0, 254));
      continue;
    }
    const name = typeof row.name === "string" ? row.name.replaceAll("\0", "").trim().slice(0, 120) : "";
    if (!wanted.get(email)) wanted.set(email, name || null);
  }

  const known = await db.account.findMany({ where: { email: { in: [...wanted.keys()] } }, select: { email: true } });
  const have = new Set(known.map((a) => a.email));
  const missing = [...wanted].filter(([email]) => !have.has(email));

  // What the emailed-code sign-in creates on a first visit: a password nobody
  // knows, and the free plan, whose first year starts at createdAt.
  const data = [];
  for (const [email, name] of missing) {
    data.push({ email, name, passwordHash: await bcrypt.hash(randomBytes(16).toString("hex"), 10), plan: "free" });
  }
  // skipDuplicates: someone may sign in for the first time while this runs.
  const { count: created } = data.length ? await db.account.createMany({ data, skipDuplicates: true }) : { count: 0 };

  const source = typeof body.source === "string" ? body.source.replace(/[^\x20-\x7e]/g, "").slice(0, 120) : "";
  console.log(`[partner] ${created} learner account(s) created${source ? `, source "${source}"` : ""}`);

  return respond({ success: true, created, existing: wanted.size - created, invalid }, 200);
}
