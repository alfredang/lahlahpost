// Plan quota enforcement for a new account, which has the Professional plan free
// for a year (profiles, team seats, uploads/month, ffmpeg minutes).
// tests/plans.test.mts covers what happens when the year ends. Fills the upload quota with SCHEDULED posts (never
// published), so nothing goes live. Run: node tests/quotas.test.mjs [baseUrl]

import { req, check, section, done, setup, teardown, assert } from "./_harness.mjs";

console.log("\nLahLah Post — plan quotas (free year)");
const ctx = await setup("quota"); // 25 profiles, 500 uploads/mo, 3 team, 1,000 ffmpeg min
const { cookie, apiKey, profileId } = ctx;

section("profile limit (25)");
{
  // setup() already created the first one.
  for (let i = 2; i <= 25; i++) await req("POST", "/api/internal/profiles", { json: { name: `qaprofile${i}` }, cookie });
  const second = await req("POST", "/api/internal/profiles", { json: { name: "qaprofile26" }, cookie });
  check("26th profile -> 429", () => assert.strictEqual(second.status, 429));
  check("error mentions the limit", () => assert.match(second.data.error, /limit/i));
}

section("team seats (3)");
{
  for (let i = 1; i <= 3; i++) await req("POST", "/api/internal/team", { json: { email: `mate${i}@example.com`, role: "member" }, cookie });
  const inv = await req("POST", "/api/internal/team", { json: { email: "mate@example.com", role: "member" }, cookie });
  check("4th teammate -> 429", () => assert.strictEqual(inv.status, 429));
}

section("ffmpeg quota reported for the plan");
{
  const usage = await req("GET", "/api/uploadposts/ffmpeg/usage", { key: apiKey });
  check("usage -> 200", () => assert.strictEqual(usage.status, 200));
  check("reports 1,000 monthly ffmpeg minutes", () => assert.strictEqual(usage.data.monthly_quota_minutes, 1000));
}

section("nobody is charged for what they have free");
{
  const pay = await req("POST", "/api/internal/billing/checkout", { json: { plan: "professional", interval: "monthly" }, cookie });
  check("buying Professional -> 409", () => { assert.strictEqual(pay.status, 409); assert.match(pay.data.error, /already have/); });
}

section("upload quota (500/month) — filled with SCHEDULED posts (no publish)");
{
  const future = new Date(Date.now() + 86400000).toISOString();
  // 500 scheduled text posts via the dashboard route (counts toward quota, never publishes).
  for (let i = 0; i < 500; i++) {
    const f = new FormData();
    f.set("profileId", profileId);
    f.set("type", "text");
    f.set("title", `q${i}`);
    f.set("platforms", JSON.stringify(["x"]));
    f.set("overrides", "{}");
    f.set("mode", "schedule");
    f.set("scheduledAt", future);
    f.set("mediaUrls", "[]");
    f.set("perPlatform", "{}");
    const r = await req("POST", "/api/internal/posts", { form: f, cookie });
    if (r.status !== 200) { console.log(`    (seed post ${i} -> ${r.status})`); break; }
  }
  // The public upload API enforces the monthly cap.
  const over = new FormData();
  over.set("user", "qaprofile");
  over.append("platform[]", "x");
  over.set("title", "should be blocked");
  const res = await req("POST", "/api/upload_text", { form: over, key: apiKey });
  check("501st upload over quota -> 429", () => assert.strictEqual(res.status, 429));
  check("429 mentions the monthly limit", () => assert.match(JSON.stringify(res.data), /(quota|limit|month)/i));
}

await teardown(ctx);
process.exit(done("quotas.test.mjs"));
