/* Cutting a page into the pieces that get translated, and putting it together again (src/lib/i18n.js). */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { create, hash, segments, translateWith, cells, hasWords } from "../src/lib/i18n.js";
import { docs, siteText } from "../src/lib/pages.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const MD = ["# A heading", "", "First line", "second line", "", "- An item", "goes on", "  1. Inside", "", "| A | `x|y` |", "|---|---|", "| 12 | B \\| C |", "", "> Quoted", "> ## Said", "", "```", "code stays", "```", "", "---", "**42**"].join("\n");

test("A page is cut into headings, paragraphs, items, cells and quotes, without the code", () => {
  assert.deepEqual(segments(MD), ["A heading", "First line\nsecond line", "An item\ngoes on", "Inside", "A", "`x|y`", "B \\| C", "Quoted", "Said"].filter((s) => hasWords(s)));
});

test("Put together again with its own words, a page is the same page", () => {
  for (const file of Object.keys(docs)) {
    const md = siteText(fs.readFileSync(path.join(ROOT, file), "utf8"));
    assert.equal(marked.parse(translateWith(md, (en) => en)), marked.parse(md), file);
  }
});

test("A translation goes into its place, and what has none stays in English", () => {
  const out = translateWith(MD, (en) => ({ "A heading": "Um\ntítulo", "An item\ngoes on": "Um item\ncontinua", A: "a|b", Said: "Dito" })[en]);
  const lines = out.split("\n");
  assert.equal(lines[0], "# Um título");
  assert.equal(lines[2], "First line");
  assert.deepEqual(lines.slice(5, 7), ["- Um item", "  continua"]);
  assert.ok(lines.some((l) => l.startsWith("| a\\|b |")), "a | in a translated cell would make a new column");
  assert.ok(lines.includes("> ## Dito"));
});

test("A piece keeps its key when only its quotes or line ends change", () => {
  assert.equal(hash("Nari’s  “bomb”"), hash("Nari's\n\"bomb\""));
  assert.match(hash("x"), /^[0-9a-f]{12}$/);
  assert.notEqual(hash("Nari"), hash("nari"));
});

test("Numbers, marks and addresses are no words", () => {
  for (const s of ["12 – 15", "https://example.com/a", "<br>", ""]) assert.equal(hasWords(s), false, s);
  for (const s of ["Nari", "é", "龍"]) assert.equal(hasWords(s), true, s);
  assert.deepEqual(cells("| a | `b|c` | d \\| e |"), ["a", "`b|c`", "d \\| e"]);
});

test("English needs no pack", async () => {
  const I = create();
  assert.equal(I.__("{n} of {all}", { n: 0, all: 3 }), "0 of 3");
  assert.equal(I.__("{unknown} stays", {}), "{unknown} stays");
  assert.equal(I.t.n(1, "{n} day", "{n} days"), "1 day");
  assert.equal(I.t.n(0, "{n} day", "{n} days"), "0 days");
  assert.equal(I.arrow, "→");
  assert.equal(await I.loadDocs(), null);
  assert.equal(I.translateMd(MD), MD);
});

test("Another language: its words, its names, its links, and the rules once they are asked for", async () => {
  let asked = 0;
  const I = create({
    pack: { lang: "ar", ui: { "Hello {who}": "مرحبا {who}", Go: '<a href="#/t/map">خريطة</a> <a href="#/t/none">؟</a>' }, names: { Forway: "فورواي" }, meta: { dir: "rtl", locale: "ar" } },
    load: async () => { asked++; return { [hash("First line\nsecond line")]: "سطر" }; },
    link: (h) => (h === "#/t/map" ? "/ar/tools/map/" : null)
  });
  assert.equal(I.__("Hello {who}", { who: "Sinoi" }), "مرحبا Sinoi");
  assert.equal(I.__("Go"), '<a href="/ar/tools/map/">خريطة</a> <a href="#/t/none">؟</a>');
  assert.deepEqual([I.term("Forway"), I.term("Nowhere"), I.term(null), I.arrow, I.locale], ["فورواي", "Nowhere", null, "←", "ar"]);
  assert.equal(I.translateMd(MD), MD, "before its words have arrived, a page is in English");
  await Promise.all([I.loadDocs(), I.loadDocs()]);
  assert.equal(asked, 1);
  assert.ok(I.translateMd(MD).includes("سطر"));
  assert.deepEqual([I.tx("First line second line"), I.tx("Forway"), I.tx("New text")], ["سطر", "فورواي", "New text"]);
});

test("When a language's words can't be loaded, the page stays in English", async () => {
  const I = create({ pack: { lang: "ja" }, load: () => Promise.reject(new Error("offline")) });
  assert.deepEqual(await I.loadDocs(), {});
  assert.equal(I.tx("Hello"), "Hello");
});
