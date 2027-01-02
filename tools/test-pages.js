/* The pages' addresses (src/lib/pages.js), the old ones included, and a page of the rules made into HTML
   (src/lib/doc.js). The pages in another language need the glossaries: "npm run build" copies them. */
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { parseHTML } from "linkedom";
import { BASE, docs, tools, folders, has, keptEnglish, siteText, docUrl, toolUrl, pageUrl, fileUrl, fromHash, LANGS } from "../src/lib/pages.js";

process.chdir(path.resolve(import.meta.dirname, ".."));   // doc.js reads the repo's files from where it runs, as the build does
const { renderDoc, REPO } = await import("../src/lib/doc.js");
const RACES = "World Lore/06 - Races.md", TIME = "World Lore/02 - Time, Calendar & Units.md";
const dom = (r) => parseHTML(`<!doctype html><html><body>${r.html}</body></html>`).document;

test("A page's address in English and in another language", () => {
  assert.equal(pageUrl("", "en"), BASE);
  assert.equal(pageUrl("search", "ja"), BASE + "ja/search/");
  assert.equal(toolUrl("map"), BASE + "tools/map/");
  assert.equal(docUrl(RACES, "pt", "a b"), BASE + "pt/" + docs[RACES].slug + "/#a%20b");
  assert.equal(fileUrl("Maps/web/a b.jpg"), BASE + "Maps/web/a%20b.jpg");
  assert.equal(has("constructor"), false);
  assert.equal(keptEnglish("LICENSE.md"), true);
  for (const to of Object.values(folders)) assert.ok(has(to), to);
});

test("Every address the site ever had still leads to its page", () => {
  for (const file of Object.keys(docs)) assert.equal(fromHash("#/doc/" + encodeURIComponent(file), "en"), docUrl(file, "en"), file);
  for (const id of Object.keys(tools)) assert.equal(fromHash("#/t/" + id, "ko"), toolUrl(id, "ko"), id);
  assert.equal(fromHash("#/doc/" + encodeURIComponent(RACES) + "?h=wozefaries", "en"), docUrl(RACES, "en", "wozefaries"));
  assert.equal(fromHash("#/t/travel?trip=t1", "en"), toolUrl("travel") + "?trip=t1");
  assert.equal(fromHash("#/search?q=Q%26A+50%25", "es"), pageUrl("search", "es") + "?q=Q%26A+50%25");
  assert.equal(fromHash("#/", "en"), BASE);
});

test("What was never an address gives nothing", () => {
  for (const h of ["", "#wozefaries", "#/doc/../secret.md", "#/t/constructor", "#/elsewhere", "#/doc/100%"]) assert.equal(fromHash(h, "en"), null, h);
});

test("The README's badges stay off the site", () => {
  const badge = (name) => `[![${name}](https://raw.githubusercontent.com/o/r/badges/${name}.svg)](https://github.com/o/r)`;
  assert.equal(siteText(`# Title\r\n\r\n${badge("tests")}\r\n${badge("coverage")} ${badge("typescript")}\r\n\r\nText`), "# Title\n\nText");
  const other = "# Title\n\n[![A map](Maps/map.jpg)](Maps/README.md)\n";
  assert.equal(siteText(other), other);
});

test("A page of the rules: its headings, what it says first, and every link where it belongs", () => {
  const r = renderDoc(RACES, "en"), page = dom(r);
  assert.ok(r.toc.length > 3 && r.toc.every((h) => h.id && h.text && /^h[23]$/.test(h.level)));
  assert.equal(new Set(r.toc.map((h) => h.id)).size, r.toc.length);
  assert.ok(r.description.length >= 40 && r.description.length <= 200);
  assert.deepEqual([r.english, r.kept], [false, false]);
  for (const t of page.querySelectorAll("table")) assert.equal(t.parentElement.className, "table-wrap");
});

test("Links between the files become the site's addresses, and the rest goes to GitHub", () => {
  for (const file of Object.keys(docs)) {
    for (const a of dom(renderDoc(file, "en")).querySelectorAll("a[href]")) {
      const to = a.getAttribute("href");
      assert.ok(/^(#|mailto:|https?:)/.test(to) || to.startsWith(BASE), `${file}: ${to}`);
      assert.ok(!/\.md(#|$)/.test(to) || to.startsWith("http"), `${file}: ${to}`);
      if (to.startsWith(REPO)) assert.equal(a.getAttribute("target"), "_blank");
    }
  }
});

test("Dice in the text can be rolled, and the ones in a link or in code can't", () => {
  const all = Object.keys(docs).flatMap((f) => [...dom(renderDoc(f, "en")).querySelectorAll("button.dice-link")]);
  assert.ok(all.length > 50);
  for (const b of all) {
    assert.match(b.getAttribute("data-expr"), /^\d*d(4|6|8|10|12|20|100)([+-]\d+)?$/);
    assert.equal(b.closest("a,code,h1,h2"), null);
  }
});

test("The page about time has a place for the Time Keeper", () => {
  const slot = dom(renderDoc(TIME, "en")).querySelector("[data-watch-slot]");
  assert.equal(slot.nextElementSibling.hasAttribute("data-watch-names"), true);
});

test("In another language, a heading keeps the English address", () => {
  const en = renderDoc(RACES, "en").toc.map((h) => h.id);
  for (const lang of LANGS) {
    const r = renderDoc(RACES, lang);
    assert.deepEqual(r.toc.map((h) => h.id), en, lang);
    for (const a of dom(r).querySelectorAll(`a[href^="${BASE}"]`)) if (/\/$/.test(a.getAttribute("href"))) assert.ok(a.getAttribute("href").startsWith(BASE + lang + "/"), a.getAttribute("href"));
  }
  assert.equal(renderDoc("LICENSE.md", "ja").kept, true);
});
