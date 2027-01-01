// Scheduling: pick a time, take the next free slot, move, cancel, and who may do
// it. Dashboard routes, REST and MCP. Nothing is published: no account is
// connected, and "post now" is only tried where it must be refused.
// Run: node tests/schedule.test.mjs [baseUrl]

import { req, check, section, done, setup, teardown, assert, tinyForm, BASE } from "./_harness.mjs";

console.log("\nLahLah Post — scheduling");
const ctx = await setup("sched");
const other = await setup("sched-other");
const { cookie, apiKey, profileId } = ctx;

const inDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString();
const form = (extra) => tinyForm({ profileId, type: "text", title: "QA", description: "words", platforms: '["telegram","discord"]', ...extra });
const create = (extra) => req("POST", "/api/internal/posts", { form: form(extra), cookie });
const patch = (body, who = cookie) => req("PATCH", "/api/internal/posts", { json: body, cookie: who });
const look = (requestId) => req("GET", `/api/uploadposts/status?request_id=${requestId}`, { key: apiKey });

let id = 0;
async function tool(name, args = {}, key = apiKey) {
  const r = await fetch(`${BASE}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name, arguments: args } }),
  }).then((x) => x.json());
  const text = r.result.content[0].text;
  return { error: r.result.isError, text, json: r.result.isError ? null : JSON.parse(text) };
}

section("dashboard: create and move");
const at = inDays(3);
const first = (await create({ mode: "schedule", scheduledAt: at })).data;
{
  check("scheduled for the time asked", () => { assert.strictEqual(first.status, "scheduled"); assert.strictEqual(first.scheduledAt, at); });
  const past = await create({ mode: "schedule", scheduledAt: inDays(-1) });
  check("a past time is refused", () => { assert.strictEqual(past.status, 400); assert.match(past.data.error, /future/); });
  const none = await create({ mode: "schedule" });
  check("no time is refused", () => assert.strictEqual(none.status, 400));

  const to = inDays(5);
  const moved = await patch({ requestId: first.requestId, action: "reschedule", scheduledAt: to });
  check("reschedule -> 200 with the new time", () => { assert.strictEqual(moved.status, 200); assert.strictEqual(moved.data.scheduledAt, to); });
  const back = await patch({ requestId: first.requestId, action: "reschedule", scheduledAt: inDays(-1) });
  check("reschedule into the past -> 400", () => assert.strictEqual(back.status, 400));
  const vague = await patch({ requestId: first.requestId, action: "reschedule", scheduledAt: "2035-01-01T09:00" });
  check("reschedule without an offset -> 400", () => assert.strictEqual(vague.status, 400));
  const now = await look(first.requestId);
  check("only the good change was kept", () => assert.strictEqual(now.data.scheduled_date, to));

  const detail = await req("GET", `/api/internal/posts?requestId=${first.requestId}&detail=1`, { cookie });
  check("the panel gets words and every network", () => {
    assert.deepStrictEqual(Object.keys(detail.data.post.results).sort(), ["discord", "telegram"]);
    assert.match(detail.data.post.words.telegram, /words/);
    assert.strictEqual(detail.data.post.profile, "qaprofile");
  });
}

section("dashboard: whose post it is");
{
  for (const action of ["reschedule", "cancel", "publish-now", "retry"]) {
    const r = await patch({ requestId: first.requestId, action, scheduledAt: inDays(9) }, other.cookie);
    check(`another account can't ${action} -> 404`, () => assert.strictEqual(r.status, 404));
  }
  const peek = await req("GET", `/api/internal/posts?requestId=${first.requestId}&detail=1`, { cookie: other.cookie });
  check("or read it -> 404", () => assert.strictEqual(peek.status, 404));
  const anon = await patch({ requestId: first.requestId, action: "cancel" }, "");
  check("signed out -> 401", () => assert.strictEqual(anon.status, 401));
  const still = await look(first.requestId);
  check("the post is untouched", () => assert.strictEqual(still.data.status, "scheduled"));
}

section("dashboard: cancel");
{
  const retry = await patch({ requestId: first.requestId, action: "retry" });
  check("a waiting post has nothing to retry -> 409", () => assert.strictEqual(retry.status, 409));
  const gone = await patch({ requestId: first.requestId, action: "cancel" });
  check("cancel -> 200", () => assert.ok(gone.data.cancelled));
  const after = await look(first.requestId);
  check("and it is gone", () => assert.strictEqual(after.status, 404));
  const draft = (await create({ mode: "draft" })).data;
  const no = await patch({ requestId: draft.requestId, action: "cancel" });
  check("cancel leaves a draft alone -> 409", () => assert.strictEqual(no.status, 409));
  const move = await patch({ requestId: draft.requestId, action: "reschedule", scheduledAt: inDays(2) });
  check("a draft can't be moved -> 409", () => assert.strictEqual(move.status, 409));
}

section("next free slot");
{
  const shown = await req("GET", `/api/internal/queue?profileId=${profileId}`, { cookie });
  const offered = shown.data.slots.find((s) => s.available).time;
  const one = await create({ mode: "queue" });
  check("the slot offered is the slot given", () => assert.strictEqual(one.data.scheduledAt, offered));
  const rush = await Promise.all([
    create({ mode: "queue" }),
    tool("post_text", { platforms: ["telegram"], caption: "a", use_next_slot: true, draft: true }),
    create({ mode: "queue" }),
    req("POST", "/api/upload_text", { form: tinyForm({ user: "qaprofile", "platform[]": "telegram", title: "t", use_next_slot: "true" }), key: apiKey }),
    create({ mode: "queue" }),
  ]);
  const times = [rush[0].data.scheduledAt, rush[2].data.scheduledAt, rush[3].data.scheduled_date, rush[4].data.scheduledAt];
  check("four at once get four different slots", () => { assert.ok(times.every(Boolean), String(times)); assert.strictEqual(new Set(times).size, 4); });
  check("use_next_slot and draft together are refused", () => assert.match(rush[1].text, /only one of/));
}

section("REST");
{
  const send = (extra) => req("POST", "/api/upload_text", { form: tinyForm({ user: "qaprofile", "platform[]": "telegram", title: "t", ...extra }), key: apiKey });
  const past = await send({ scheduled_date: inDays(-2) });
  check("a past scheduled_date -> 400, not posted", () => assert.strictEqual(past.status, 400));
  const both = await send({ scheduled_date: inDays(2), use_next_slot: "true" });
  check("a date and use_next_slot -> 400", () => assert.strictEqual(both.status, 400));
  const post = (await send({ scheduled_date: inDays(2) })).data;
  const edit = (json, key = apiKey) => req("PATCH", "/api/uploadposts/schedule", { json, key });
  const to = inDays(4);
  const moved = await edit({ request_id: post.request_id, scheduled_date: to });
  check("PATCH moves it", () => assert.strictEqual(moved.data.scheduled_date, to));
  const back = await edit({ request_id: post.request_id, scheduled_date: inDays(-1) });
  check("PATCH into the past -> 400", () => assert.strictEqual(back.status, 400));
  const slot = await edit({ request_id: post.request_id, use_next_slot: true });
  check("PATCH use_next_slot gives a later time", () => { assert.strictEqual(slot.status, 200); assert.ok(Date.parse(slot.data.scheduled_date) > Date.now()); });
  const theirs = await edit({ request_id: post.request_id, scheduled_date: to }, other.apiKey);
  check("another account -> 404", () => assert.strictEqual(theirs.status, 404));
  const list = await req("GET", "/api/uploadposts/schedule", { key: apiKey });
  check("listed soonest first", () => {
    const t = list.data.scheduled.map((p) => p.scheduled_date);
    assert.deepStrictEqual(t, [...t].sort());
  });
}

section("MCP");
{
  const made = (await create({ mode: "schedule", scheduledAt: inDays(6) })).data.requestId;
  const to = "2035-01-15T09:00:00+08:00";
  const moved = await tool("reschedule_post", { request_id: made, scheduled_date: to });
  check("reschedule_post returns the new time", () => { assert.strictEqual(moved.json.status, "scheduled"); assert.strictEqual(moved.json.scheduled_date, "2035-01-15T01:00:00.000Z"); });
  const past = await tool("reschedule_post", { request_id: made, scheduled_date: "2020-01-15T09:00:00+08:00" });
  check("a past time is refused", () => assert.match(past.text, /in the future/));
  const naive = await tool("reschedule_post", { request_id: made, scheduled_date: "2035-01-15T09:00:00" });
  check("a time without an offset is refused", () => assert.match(naive.text, /UTC offset/));
  const theirs = await tool("reschedule_post", { request_id: made, scheduled_date: to }, other.apiKey);
  check("another account can't move it", () => assert.match(theirs.text, /No scheduled post/));
  const both = await tool("post_text", { platforms: ["telegram"], caption: "x", scheduled_date: to, use_next_slot: true });
  check("scheduled_date and use_next_slot are refused", () => assert.match(both.text, /only one of/));
  const closed = await tool("post_text", { platforms: ["telegram"], caption: "x", use_next_slot: true });
  check("use_next_slot still needs a connected channel", () => assert.match(closed.text, /isn't connected/));
  const list = await tool("list_posts", { status: "scheduled", limit: 50 });
  check("list_posts shows scheduled posts soonest first", () => {
    const t = list.json.posts.map((p) => p.scheduled_date);
    assert.ok(t.length >= 5 && t.every(Boolean));
    assert.deepStrictEqual(t, [...t].sort());
  });
  const tools = await fetch(`${BASE}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  }).then((r) => r.json());
  check("all three posting tools offer use_next_slot", () => {
    for (const n of ["upload_video", "post_photos", "post_text"]) {
      assert.strictEqual(tools.result.tools.find((t) => t.name === n).inputSchema.properties.use_next_slot.type, "boolean", n);
    }
  });
}

await teardown(ctx);
await teardown(other);
process.exit(done("schedule.test.mjs"));
