/* The translators' commands (tools/i18n.js): what is left, a work file, saving it, and dropping what is old. They run on a
   small store of their own, never on i18n/. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { runTool, folder } from "./run-tool.js";
import { hash } from "../src/lib/i18n.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const page = fs.readdirSync(path.join(ROOT, "World Lore")).find((n) => /^02 /.test(n)), FILE = "World Lore/" + page;
const handouts = { mtime: fs.statSync(path.join(ROOT, "Handouts/source/handouts.html")).mtimeMs, segments: ["A notice for the wall"] };
const store = (more = {}) => folder({
  "i18n/.cache/handouts.json": handouts,
  ...Object.fromEntries(["ja", "pt"].map((l) => [`i18n/${l}/meta.json`, fs.readFileSync(path.join(ROOT, `i18n/${l}/meta.json`), "utf8")])), ...more
});
const i18n = (disk, ...args) => runTool("i18n.js", args, disk, { RUN_TOOL_ONLY: "i18n" });

test("The work list: only what is missing, each text once, as long as asked for", () => {
  const disk = store({ "i18n/ja/Handouts/source/handouts.html.json": {} });
  const { code } = i18n(disk, "todo", "--lang", "ja", "--file", FILE, "--out", path.join(disk.at, "work.json"));
  assert.equal(code, 0);
  const work = disk.json("work.json");
  assert.ok(work.items.length > 5);
  assert.ok(work.items.every((x) => x.part === FILE && x.h === hash(x.en) && x.t === ""));
  assert.equal(new Set(work.items.map((x) => x.h)).size, work.items.length);

  i18n(disk, "todo", "--lang", "ja", "--file", FILE, "--max-words", "1", "--out", path.join(disk.at, "short.json"));
  assert.equal(disk.json("short.json").items.length, 1);

  disk.add({ [`i18n/ja/${FILE}.json`]: { [work.items[0].h]: { en: work.items[0].en, t: "済み" } } });
  i18n(disk, "todo", "--lang", "ja", "--file", FILE, "--out", path.join(disk.at, "left.json"));
  assert.deepEqual(disk.json("left.json").items.map((x) => x.h), work.items.slice(1).map((x) => x.h));
});

test("The work list: a part or a phase of its own, and as pairs", () => {
  const disk = store(), only = i18n(disk, "todo", "--lang", "pt", "--part", "handouts", "--pairs");
  assert.match(only.out, new RegExp(`"${hash("A notice for the wall")}":"A notice for the wall"`));
  assert.match(only.out, /1 segments, 5 words/);
  i18n(disk, "todo", "--lang", "pt", "--phase", "1", "--out", path.join(disk.at, "one.json"));
  const parts = new Set(disk.json("one.json").items.map((x) => x.part));
  assert.ok(parts.has("ui") && parts.has(FILE));
  assert.ok(!parts.has("handouts") && !parts.has("Maps/README.md"));
});

test("An unknown language is refused, and a file that can't be read", () => {
  for (const args of [["todo", "--lang", "xx"], ["apply", "--lang", "xx", "a.json"], ["apply", "--lang", "ja", "/nowhere.json"], ["names", "--work", "/nowhere.json"]]) {
    const { code, out } = i18n(store(), ...args);
    assert.equal(code, 1, args.join(" "));
    assert.match(out, /--lang must be one of|Couldn't read|--work work\.json/);
  }
});

test("Saving: a numbered list goes to the right texts, line breaks and bold included", () => {
  const disk = store();
  i18n(disk, "todo", "--lang", "ja", "--part", "handouts", "--out", path.join(disk.at, "work.json"));
  disk.add({ "ja.json": { 1: "壁の⏎**お知らせ:**です" } });
  const { code, out } = i18n(disk, "apply", "--lang", "ja", "--work", path.join(disk.at, "work.json"), path.join(disk.at, "ja.json"));
  assert.equal(code, 0);
  assert.match(out, /ja: saved 1 translations/);
  // Markdown doesn't close bold between a colon and a letter, so a space goes in.
  assert.deepEqual(disk.json("i18n/ja/Handouts/source/handouts.html.json"), { [hash("A notice for the wall")]: { en: "A notice for the wall", t: "壁の\n**お知らせ:** です" } });
});

test("Saving: a changed link is pointed out, an unknown text is counted and not kept", () => {
  const disk = store();
  i18n(disk, "todo", "--lang", "pt", "--phase", "1", "--out", path.join(disk.at, "work.json"));
  const work = disk.json("work.json"), linked = work.items.find((x) => /\]\([^)]+\)/.test(x.en));
  disk.add({ "flat.json": { [linked.h]: "sem ligação", "0123456789ab": "de ninguém" } });
  const { out } = i18n(disk, "apply", "--lang", "pt", path.join(disk.at, "flat.json"));
  assert.match(out, new RegExp(`check ${linked.h} .*markup differs`));
  assert.match(out, /saved 1 translations, 1 to check, 1 hashes not found: 0123456789ab/);
  assert.equal(disk.json(`i18n/pt/${linked.part}.json`)[linked.h].t, "sem ligação");

  // The work file itself, filled in, goes in the same way.
  linked.t = linked.en;
  disk.add({ "work.json": work });
  assert.match(i18n(disk, "apply", path.join(disk.at, "work.json")).out, /pt: saved 1 translations\.\n/);
});

test("Dropping: only translations whose English is gone, and an empty file goes too", () => {
  const disk = store();
  disk.add({
    "i18n/ja/Handouts/source/handouts.html.json": { [hash("A notice for the wall")]: { en: "A notice for the wall", t: "お知らせ" }, ffffffffffff: { en: "Old", t: "古い" } },
    "i18n/ja/World Lore/Gone.md.json": { eeeeeeeeeeee: { en: "Gone", t: "消えた" } }
  });
  const { out } = i18n(disk, "prune");
  assert.match(out, /Dropped 2 translations/);
  assert.deepEqual(Object.keys(disk.json("i18n/ja/Handouts/source/handouts.html.json")), [hash("A notice for the wall")]);
  assert.ok(!disk.has("i18n/ja/World Lore/Gone.md.json"));
  assert.ok(disk.has("i18n/ja/meta.json"));
});

test("How much is done: the same in status and in CI's report", () => {
  const disk = store({ "i18n/ja/Handouts/source/handouts.html.json": { [hash("A notice for the wall")]: { en: "A notice for the wall", t: "お知らせ" } } });
  const status = i18n(disk, "status", "--lang", "ja").out, report = i18n(disk, "report").out;
  const [, done, all] = status.match(/^ja: [\d.]+% \((\d+)\/(\d+) words\)/);
  assert.equal(+done, 5);
  assert.match(status, new RegExp(`${FILE.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")}: 0/`));
  assert.ok(report.includes(`| ja | 0% |`) && report.includes(`| ${all - done} |`));
});

test("The build's files: the words of each language, and how complete it is", () => {
  const atlas = {
    "rules.json": { keep_as_is: ["Vraki"], projects: [{ id: "campaign", keep_as_is: ["West March"] }] },
    "questions.json": { questions: [{ id: "campaign-place-names", languages: ["pt"], names: ["Waterfall"] }] }
  };
  const list = { landmarks: {}, terms: { Ball: "b" }, names: { Waterfall: "w", Sanbi: "s" }, projects: { websites: {}, "campaign-parts": {}, campaign: { Sanbi: "ours" } } };
  for (const l of ["zh", "ja", "pt", "es", "ar", "ko"]) atlas[`glossary/${l}.json`] = list;
  const disk = store(Object.fromEntries(Object.entries(atlas).map(([f, v]) => [`i18n/.cache/atlas/${f}`, v])));
  disk.add({ "i18n/ja/ui.json": { [hash("Settings")]: { en: "Settings", t: "設定" } } });
  const { code, out } = i18n(disk, "build", path.join(disk.at, "out"));
  assert.equal(code, 0, out);
  const load = (f) => { const window = {}; new Function("window", disk.read("out/" + f))(window); return window; };
  const ja = load("ja.js").VW_I18N, pt = load("pt.js").VW_I18N;
  assert.deepEqual(ja.ui, { Settings: "設定" });
  assert.deepEqual(ja.names, { Ball: "b", Waterfall: "w", Sanbi: "ours", Vraki: "Vraki", "West March": "West March" });
  assert.equal(pt.names.Waterfall, undefined, "a name that waits for an answer stays in English");
  const langs = load("languages.js").VW_LANGS;
  assert.deepEqual(langs[0], { code: "en", name: "English", english: "English", html: "en", dir: "ltr", coverage: 1 });
  assert.ok(langs.find((l) => l.code === "ja").coverage < 0.1);

  // The names in a work file, spelled as the glossary has them, and the ones it doesn't have.
  disk.add({ "w.json": { items: [{ en: "From Sanbi to Waterfall with Zorblax" }] } });
  const names = i18n(disk, "names", "--work", path.join(disk.at, "w.json"), "--langs", "ja,pt").out;
  assert.match(names, /Sanbi: ja ours \| pt ours/);
  assert.match(names, /Waterfall: ja w \| pt \?/);
  assert.match(names, /No entry yet: .*Zorblax/);
});
