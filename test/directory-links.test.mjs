import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

const BASE = "https://dylan2045ad.github.io/dylan2045-ad/";
const pages = ["index.html", "directory/index.html", "directory/newsletter.html", "directory/sponsor.html"];
const localLinks = /<a\b[^>]*href="([^"]+)"/gi;

it("directory navigation stays inside the GitHub Pages project path", () => {
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    for (const match of html.matchAll(localLinks)) {
      const href = match[1];
      if (!href.startsWith("/") || href.startsWith("//")) continue;
      if (!href.startsWith("/directory")) continue;
      assert.fail(`${page} contains root-relative directory link: ${href}`);
    }
  }
  for (const [page, expected] of Object.entries({
    "index.html": "directory/",
    "directory/index.html": "newsletter.html",
    "directory/newsletter.html": "./",
    "directory/sponsor.html": "sponsor.html",
  })) {
    const html = readFileSync(page, "utf8");
    assert.ok(html.includes(`href="${expected}"`), `${page} missing ${expected}`);
  }
  assert.equal(new URL("directory/", BASE).pathname, "/dylan2045-ad/directory/");
  assert.equal(new URL("newsletter.html", new URL("directory/", BASE)).pathname,
    "/dylan2045-ad/directory/newsletter.html");
});
