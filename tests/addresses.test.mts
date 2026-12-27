// Unit test for the site's two addresses: an AI app stays tied to the one it was
// added with. Pure functions, no server.
// Run: npx tsx tests/addresses.test.mts
import { check, section, done, assert } from "./_harness.mjs";
import { ownAddresses, requestBase } from "../src/lib/base-url";

console.log("\nLahLah Post — addresses");
const NEW = "https://lahlahpost.tertiaryinfotech.com";
const OLD = "https://socialmediapost.tertiaryinfotech.com";
const from = (host: string) => requestBase({ headers: new Headers({ host }) }, "http://localhost:3000");

for (const main of [OLD, NEW]) {
  section(`main address ${main}`);
  process.env.PUBLIC_BASE_URL = main;
  check("each address answers as itself", () => assert.deepStrictEqual([from(new URL(NEW).host), from(new URL(OLD).host)], [NEW, OLD]));
  check("a made-up host gets the main address", () => assert.strictEqual(from("evil.example"), main));
}
section("somebody else's server");
process.env.PUBLIC_BASE_URL = "https://post.example.com";
check("only knows its own address", () => assert.deepStrictEqual(ownAddresses(), ["https://post.example.com"]));
check("and doesn't answer as ours", () => assert.strictEqual(from(new URL(NEW).host), "https://post.example.com"));

process.exit(done("addresses"));
