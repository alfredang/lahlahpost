// The scheduler against a real database: nothing goes out twice, and nothing is
// lost to a restart. Every publisher is replaced by a fake, so no network is ever
// called. It publishes whatever is due in the database it is given, so it only
// runs on one named for the purpose:
//   TEST_DATABASE_URL=postgresql://…@localhost:55434/scheduler_test node --import tsx tests/scheduler.test.mts

import assert from "node:assert";

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  console.log("\nscheduler.test.mts: skipped, TEST_DATABASE_URL is not set");
  process.exit(0);
}
const where = new URL(url);
if (!["localhost", "127.0.0.1"].includes(where.hostname) || !where.pathname.includes("test")) {
  console.error("scheduler.test.mts: TEST_DATABASE_URL must be a local database with 'test' in its name");
  process.exit(1);
}
process.env.DATABASE_URL = url;

const { db } = await import("../src/lib/db");
const { REAL_PUBLISHERS } = await import("../src/lib/publishers");
const { publishPost, claimRetry, publishPipelineItem } = await import("../src/lib/publish");
const { claimPost, reschedulePost, cancelScheduled } = await import("../src/lib/schedule");
const { schedulerTick, recoverInterrupted } = await import("../src/lib/scheduler");

let passed = 0;
let failed = 0;
async function check(name: string, fn: () => unknown) {
  try { await fn(); passed++; console.log(`  ✅ ${name}`); }
  catch (e) { failed++; console.log(`  ❌ ${name}: ${(e as Error).message}`); }
}

// Every send, as "network:words".
const sent: string[] = [];
let broken = new Set<string>();
for (const k of Object.keys(REAL_PUBLISHERS)) delete REAL_PUBLISHERS[k];
for (const k of ["telegram", "discord"]) {
  REAL_PUBLISHERS[k] = async ({ caption }) => {
    sent.push(`${k}:${caption}`);
    await new Promise((r) => setTimeout(r, 40));
    if (broken.has(k)) throw new Error("refused");
    return { url: `https://example.test/${k}/${sent.length}`, externalId: String(sent.length) };
  };
}

await db.account.deleteMany();
const account = await db.account.create({ data: { email: "qa-scheduler@example.test", passwordHash: "x" } });
const profile = await db.profile.create({
  data: {
    accountId: account.id, name: "qa",
    socialAccounts: { create: ["telegram", "discord"].map((platform) => ({ platform, handle: "qa", accessToken: "fake", externalUserId: "1" })) },
  },
});
let n = 0;
async function post(data: { status?: string; scheduledAt?: Date | null; createdAt?: Date; targets?: [string, string][] } = {}) {
  const words = `post ${++n}`;
  const p = await db.post.create({
    data: {
      profileId: profile.id, type: "text", title: "", description: words,
      status: data.status ?? "scheduled",
      scheduledAt: data.scheduledAt === undefined ? new Date(Date.now() - 1000) : data.scheduledAt,
      ...(data.createdAt ? { createdAt: data.createdAt } : {}),
      targets: { create: (data.targets ?? [["telegram", "pending"], ["discord", "pending"]]).map(([platform, status]) => ({ platform, status, adaptedBody: words })) },
    },
  });
  return { id: p.id, words };
}
const times = (words: string) => sent.filter((s) => s.endsWith(`:${words}`)).length;
const state = async (id: string) => {
  const p = await db.post.findUnique({ where: { id }, include: { targets: true } });
  return p && { status: p.status, targets: Object.fromEntries(p.targets.map((t) => [t.platform, t])) };
};
const notices = () => db.notification.count();

console.log("\nLahLah Post — scheduler\n\n── never twice ──");
{
  const p = await post();
  await Promise.all([schedulerTick(), schedulerTick(), schedulerTick(), schedulerTick()]);
  await check("four overlapping ticks send each network once", async () => {
    assert.strictEqual(times(p.words), 2);
    assert.strictEqual((await state(p.id))?.status, "published");
  });
  await check("and say so once", async () => assert.strictEqual(await notices(), 1));
}
{
  const p = await post();
  const byHand = (async () => { if (await claimPost(p.id, ["draft", "scheduled"])) await publishPost(p.id); })();
  await Promise.all([byHand, schedulerTick()]);
  await check("'post it now' against a tick sends once", () => assert.strictEqual(times(p.words), 2));
}
{
  const p = await post();
  const claimed = await Promise.all([1, 2, 3].map(() => claimPost(p.id, ["scheduled"])));
  await check("only one caller can claim a post", () => assert.strictEqual(claimed.filter(Boolean).length, 1));
  await check("a claimed post can't be moved or cancelled", async () => {
    assert.strictEqual(await reschedulePost(p.id, new Date(Date.now() + 9e6)), false);
    assert.strictEqual(await cancelScheduled(p.id), false);
  });
  await publishPost(p.id);
}
{
  const p = await post();
  await reschedulePost(p.id, new Date(Date.now() + 3_600_000));
  await schedulerTick();
  await check("a post moved to later waits", () => assert.strictEqual(times(p.words), 0));
  await cancelScheduled(p.id);
}
{
  broken = new Set(["discord"]);
  const p = await post();
  await schedulerTick();
  broken = new Set();
  await check("one network failing leaves the post partly published", async () => assert.strictEqual((await state(p.id))?.status, "partial"));
  const claims = await Promise.all([claimRetry(p.id), claimRetry(p.id)]);
  await publishPost(p.id);
  await check("two retries count as one, and the network that worked is left alone", async () => {
    assert.strictEqual(claims.filter(Boolean).length, 1);
    assert.strictEqual(sent.filter((s) => s === `telegram:${p.words}`).length, 1);
    assert.strictEqual(sent.filter((s) => s === `discord:${p.words}`).length, 2);
    assert.strictEqual((await state(p.id))?.status, "published");
  });
}

console.log("\n── restarts ──");
{
  const p = await post({ scheduledAt: new Date(Date.now() - 3 * 3_600_000) });
  await schedulerTick();
  await check("a post that fell due while the site was down goes out at the next start", () => assert.strictEqual(times(p.words), 2));
}
{
  // Cut off while sending to Telegram; Discord not reached.
  const p = await post({ status: "publishing", targets: [["telegram", "publishing"], ["discord", "pending"]] });
  await recoverInterrupted();
  await check("one look isn't enough to call a post interrupted", async () => assert.strictEqual((await state(p.id))?.status, "publishing"));
  await Promise.all([recoverInterrupted(), recoverInterrupted()]);
  const s = await state(p.id);
  await check("the network it was sending to isn't sent again", () => {
    assert.strictEqual(sent.includes(`telegram:${p.words}`), false);
    assert.match(s!.targets.telegram.error!, /may already be live/);
  });
  await check("the one it hadn't reached is", () => {
    assert.strictEqual(sent.filter((x) => x === `discord:${p.words}`).length, 1);
    assert.strictEqual(s!.status, "partial");
  });
}
{
  const old = new Date(Date.now() - 3 * 86_400_000);
  const p = await post({ status: "publishing", scheduledAt: null, createdAt: old });
  await recoverInterrupted();
  await recoverInterrupted();
  await check("a post stuck for days is marked failed, not sent out of the blue", async () => {
    assert.strictEqual(times(p.words), 0);
    assert.strictEqual((await state(p.id))?.status, "failed");
  });
}
{
  const p = await post({ status: "publishing" });
  const sending = publishPost(p.id);
  await recoverInterrupted();
  await recoverInterrupted();
  await sending;
  await check("a post being sent right now is left to finish", async () => {
    assert.strictEqual(times(p.words), 2);
    assert.strictEqual((await state(p.id))?.status, "published");
  });
}

console.log("\n── pipelines ──");
{
  const pipe = await db.pipeline.create({
    data: {
      profileId: profile.id, name: "qa", platforms: '["telegram"]', timezone: "UTC", status: "active",
      activeDays: '["mon","tue","wed","thu","fri","sat","sun"]', slotTimes: '["00:00","12:00"]',
      createdAt: new Date(Date.now() - 2 * 86_400_000),
      items: { create: [0, 1].map((order) => ({ order, type: "text", title: "", description: `item ${order}`, mediaFiles: "[]" })) },
    },
    include: { items: { orderBy: { order: "asc" } } },
  });
  await Promise.all([schedulerTick(), schedulerTick(), schedulerTick()]);
  await check("overlapping ticks use one slot for one item", () => assert.strictEqual(sent.filter((s) => s.startsWith("telegram:item")).length, 1));
  const item = (await db.pipelineItem.findFirst({ where: { pipelineId: pipe.id, status: "pending" } }))!;
  await Promise.all([publishPipelineItem(pipe, item), publishPipelineItem(pipe, item)]);
  await check("running the next item twice sends it once", () => assert.strictEqual(sent.filter((s) => s === `telegram:${item.description}`).length, 1));
}

await db.account.deleteMany();
await db.$disconnect();
console.log(`\nscheduler.test.mts: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
