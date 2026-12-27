// Unit test for Social marketing's rules. Pure functions, no server.
// Run: npx tsx tests/social-copy.test.mts
import { check, section, done, assert } from "./_harness.mjs";
import { checkSocial, draftSocial, fitSocial } from "../src/lib/social-copy";
import { fitPhoto } from "../src/lib/photo-fit";
import { graphemeLength } from "../src/lib/platforms";
import { composeCopy } from "../src/lib/video-post";

console.log("\nLahLah Post — social posts");

section("posts fit their network");
check("LinkedIn is cut at 3,000 characters", () => assert.strictEqual(graphemeLength(fitSocial("linkedin", "a".repeat(4000)).caption), 3000));
check("Facebook keeps a long post", () => assert.strictEqual(fitSocial("facebook", "a".repeat(4000)).caption.length, 4000));
check("Instagram keeps five hashtags", () => assert.strictEqual(fitSocial("instagram", "Hi #a1 #b1 #c1 #d1 #e1 #f1 #g1").caption, "Hi #a1 #b1 #c1 #d1 #e1"));
check("Bluesky is cut at 300 characters", () => assert.strictEqual(graphemeLength(fitSocial("bluesky", "a".repeat(900)).caption), 300));
check("Telegram leaves room for a picture", () => assert.strictEqual(graphemeLength(fitSocial("telegram", "a".repeat(2000)).caption), 1024));
check("an empty post is a problem", () => assert.strictEqual(checkSocial("facebook", " ")[0].level, "fix"));

section("the plain draft uses only the person's words");
{
  const d = draftSocial({ topic: "Pottery class starts 6 February" });
  check("Facebook gets the brief as written", () => assert.strictEqual(d.facebook.caption, "Pottery class starts 6 February"));
  check("LinkedIn gets hashtags from the brief", () => assert.match(d.linkedin.caption, /#pottery/));
}

section("each network gets its own post");
{
  const c = composeCopy(["facebook", "linkedin"], "", "FB words", { facebook: "FB words", linkedin: "LI words" });
  check("LinkedIn's words are its own", () => assert.strictEqual(c.overrides.linkedin_description, "LI words"));
  check("no title is repeated above the post", () => assert.strictEqual(c.overrides.linkedin_title, ""));
}

section("photos are cropped to a shape Instagram accepts");
{
  const phone = fitPhoto(3024, 4032); // 3:4, a phone held upright
  check("an upright phone photo becomes 4:5", () => assert.deepStrictEqual([phone.width, phone.height, phone.cropped], [3024, 3780, true]));
  check("and is centred", () => assert.strictEqual(phone.y, 126));
  check("and no wider than 1440", () => assert.deepStrictEqual([phone.outWidth, phone.outHeight], [1440, 1800]));
  const wide = fitPhoto(3000, 1000);
  check("a panorama is cut to 1.91:1", () => assert.deepStrictEqual([wide.width, wide.height], [1910, 1000]));
  const square = fitPhoto(800, 800);
  check("a small square is left alone", () => assert.deepStrictEqual([square.outWidth, square.outHeight, square.cropped], [800, 800, false]));
}

process.exit(done("social-copy"));
