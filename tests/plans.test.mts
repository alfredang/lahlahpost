// Unit test for the free year. Pure functions, no server.
// Run: npx tsx tests/plans.test.mts
import { check, section, done, assert } from "./_harness.mjs";
import { freeYearEnds, planFor } from "../src/lib/plans";

console.log("\nLahLah Post — free for one year");
const on = (s: string) => new Date(`${s}T12:00:00+08:00`);
const account = (plan: string, created: string) => ({ plan, createdAt: on(created) });

section("who gets it");
check("an account from before the offer gets 12 months from its first day", () =>
  assert.strictEqual(freeYearEnds(account("free", "2026-07-01"), on("2026-12-29"))?.toISOString(), "2027-12-27T16:00:00.000Z"));
check("a new account gets 12 months from sign-up", () =>
  assert.strictEqual(freeYearEnds(account("free", "2027-03-10"), on("2027-03-11"))?.toISOString(), on("2028-03-10").toISOString()));
check("they have Professional's limits", () => assert.strictEqual(planFor(account("free", "2027-03-10"), on("2027-03-11")).uploadsPerMonth, 500));
check("a paying account keeps its own plan", () => {
  assert.strictEqual(freeYearEnds(account("basic", "2026-07-01"), on("2027-01-01")), null);
  assert.strictEqual(planFor(account("business", "2026-07-01"), on("2027-01-01")).id, "business");
});

section("afterwards");
check("the account is on Free", () => assert.strictEqual(planFor(account("free", "2027-03-10"), on("2028-03-11")).id, "free"));
check("leap day sign-ups end on 1 March", () =>
  assert.strictEqual(freeYearEnds(account("free", "2028-02-29"), on("2028-03-01"))?.toISOString().slice(0, 10), "2029-03-01"));

process.exit(done("plans"));
