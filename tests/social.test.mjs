// Social marketing: the writer and image endpoints, and saving its posts.
// Posts are saved as drafts, so nothing is published.
// Run: node tests/social.test.mjs [baseUrl]
import { req, check, section, done, setup, teardown, tinyForm, assert } from "./_harness.mjs";

console.log("\nLahLah Post — social marketing");
const ctx = await setup("social");
const { cookie, profileId } = ctx;

section("writing posts");
{
  const anon = await req("POST", "/api/internal/social-copy", { json: { topic: "x" } });
  check("signed out -> 401", () => assert.strictEqual(anon.status, 401));
  const empty = await req("POST", "/api/internal/social-copy", { json: { topic: " " }, cookie });
  check("no topic -> 400", () => assert.strictEqual(empty.status, 400));
  const r = await req("POST", "/api/internal/social-copy", { json: { topic: "Pottery class starts 6 February" }, cookie });
  check("a post for each of the three networks", () =>
    assert.deepStrictEqual(Object.keys(r.data.copy).sort(), ["facebook", "instagram", "linkedin"]));
  check("every post has words", () => assert.ok(Object.values(r.data.copy).every((c) => c.caption.trim())));
  check("an image is described", () => assert.ok(r.data.image_prompt));
  check("a plain draft says why", () => assert.ok(r.data.written_by === "ai" || r.data.note));
  const more = await req("POST", "/api/internal/social-copy", { json: { topic: "Pottery", networks: ["threads", "telegram"] }, cookie });
  check("other networks when asked for", () => assert.deepStrictEqual(Object.keys(more.data.copy).sort(), ["telegram", "threads"]));
  const one = await req("POST", "/api/internal/social-copy", { json: { topic: "Pottery", networks: ["linkedin", "tiktok"] }, cookie });
  check("only the networks asked for", () => assert.deepStrictEqual(Object.keys(one.data.copy), ["linkedin"]));
}

section("making images");
{
  const anon = await req("POST", "/api/internal/image", { json: { prompt: "x" } });
  check("signed out -> 401", () => assert.strictEqual(anon.status, 401));
  const empty = await req("POST", "/api/internal/image", { json: {}, cookie });
  check("no description -> 400", () => assert.strictEqual(empty.status, 400));
  const state = await req("GET", "/api/internal/image", { cookie });
  check("says whether images are set up", () => assert.strictEqual(typeof state.data.ready, "boolean"));
  if (!state.data.ready) {
    const r = await req("POST", "/api/internal/image", { json: { prompt: "a bowl" }, cookie });
    check("not set up -> 503 with a next step", () => { assert.strictEqual(r.status, 503); assert.match(r.data.error, /own image/); });
  }
}

section("saving the posts");
{
  const base = { profileId, title: "FB words", description: "FB words", mode: "draft" };
  const text = await req("POST", "/api/internal/posts", {
    form: tinyForm({ ...base, type: "text", platforms: JSON.stringify(["facebook", "linkedin"]), overrides: JSON.stringify({ linkedin_description: "LI words" }) }), cookie,
  });
  check("words only, to Facebook and LinkedIn", () => assert.strictEqual(text.data.status, "draft"));
  const ig = await req("POST", "/api/internal/posts", {
    form: tinyForm({ ...base, type: "text", platforms: JSON.stringify(["instagram"]) }), cookie,
  });
  check("Instagram without an image -> 400", () => assert.strictEqual(ig.status, 400));
}

await teardown(ctx);
process.exit(done("social"));
