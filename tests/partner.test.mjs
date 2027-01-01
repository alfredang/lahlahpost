// /api/partner/learners: who may call it, what it makes, and what it leaves alone.
// Administrators are made in the database, so the second half needs a key:
//   QA_ADMIN_API_KEY=up_… node tests/partner.test.mjs [baseUrl]
// The accounts it makes (qa-partner-…@example.test) stay behind; use a throwaway database.

import { req, check, section, done, setup, teardown, assert, uniqueEmail } from "./_harness.mjs";

console.log("\nLahLah Post — partner learners");
const ctx = await setup("partner");
const PATH = "/api/partner/learners";

section("who may call it");
{
  const none = await req("GET", PATH);
  check("no key -> 401", () => assert.strictEqual(none.status, 401));
  const test = await req("GET", PATH, { key: ctx.apiKey });
  check("an ordinary account's key -> 403", () => assert.strictEqual(test.status, 403));
  const made = uniqueEmail("partner-refused");
  const post = await req("POST", PATH, { json: { learners: [{ email: made }] }, key: ctx.apiKey });
  check("and it can't create anyone", () => assert.strictEqual(post.status, 403));
  const cookie = await req("GET", PATH, { cookie: ctx.cookie });
  check("a browser session is not enough -> 401", () => assert.strictEqual(cookie.status, 401));
}

const key = process.env.QA_ADMIN_API_KEY;
if (!key) {
  console.log("  (skipped the administrator checks: QA_ADMIN_API_KEY is not set)");
} else {
  section("administrator");
  const send = (json) => req("POST", PATH, { json, key });
  const ok = await req("GET", PATH, { key });
  check("connection test -> { success: true }", () => { assert.strictEqual(ok.status, 200); assert.deepStrictEqual(ok.data, { success: true }); });

  const a = uniqueEmail("partner-a");
  const b = uniqueEmail("partner-b");
  const first = await send({
    learners: [{ email: ` ${a.toUpperCase()} `, name: "Ada" }, { email: a }, { email: b, name: "Ben" }, { email: ctx.email, name: "Someone Else" }, { email: "not-an-email" }, { name: "No email" }, null],
    source: "TMS: TGS-0000000000",
  });
  check("creates the missing ones only", () =>
    assert.deepStrictEqual(first.data, { success: true, created: 2, existing: 1, invalid: ["not-an-email", "", ""] }));
  const again = await send({ learners: [{ email: a }, { email: b }] });
  check("sending them again changes nothing", () => assert.deepStrictEqual(again.data, { success: true, created: 0, existing: 2, invalid: [] }));
  const login = await req("POST", "/api/auth/login", { json: { email: ctx.email, password: "qapass1234" } });
  check("an account that existed keeps its password", () => assert.strictEqual(login.status, 200));
  const guess = await req("POST", "/api/auth/login", { json: { email: a, password: "" } });
  check("a new account has no password to guess", () => assert.notStrictEqual(guess.status, 200));

  const both = uniqueEmail("partner-race");
  const race = await Promise.all([1, 2, 3].map(() => send({ learners: [{ email: both }] })));
  check("three at once make one account", () => assert.strictEqual(race.reduce((n, r) => n + r.data.created, 0), 1));

  const empty = await send({ learners: [] });
  check("no learners -> 400", () => assert.strictEqual(empty.status, 400));
  const many = await send({ learners: Array.from({ length: 201 }, (_, i) => ({ email: `x${i}@example.test` })) });
  check("201 learners -> 400", () => assert.strictEqual(many.status, 400));
  let last;
  for (let i = 0; i < 31; i++) last = await req("GET", PATH, { key });
  check("more than 30 requests a minute -> 429", () => assert.strictEqual(last.status, 429));
}

await teardown(ctx);
process.exit(done("partner.test.mjs"));
