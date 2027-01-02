/* The tools that copy Vraki Atlas's and the lore site's files at each deploy (city-views.js, shared-map.js, glossary.js,
   world-map.js). What matters most: a broken file is left out, and the site is never half there. */
import test from "node:test";
import assert from "node:assert/strict";
import { runTool, folder } from "./run-tool.js";

const PNG = Buffer.from("89504e470d0a1a0a00", "hex"), WEBP = Buffer.from("RIFF0000WEBPxx", "latin1");

/* ---------------- the city views ---------------- */
const view = (id, more = {}, where = "") => ({ id, format: 1, size: [100, 50], points: [], exits: [], pictures: { pixel: { file: `${where}pixel/${id}.png` } }, ...more });
function views(main, sides = {}) {
  const files = {
    "index.json": { format: 1, views: Object.keys(main), sides: Object.keys(sides) },
    "types.json": { default: "pixel", types: [{ id: "pixel", name: "Pixel", filter: "crisp", extra: 1 }] }
  };
  for (const [id, v] of Object.entries(main)) Object.assign(files, { [`${id}.json`]: v, [`pixel/${id}.png`]: PNG });
  for (const [id, v] of Object.entries(sides)) Object.assign(files, { [`sides/${id}.json`]: v, [`sides/pixel/${id}.png`]: PNG });
  return files;
}
const copyViews = (files) => { const r = runTool("city-views.js", [folder(files).at]); return { ...r, index: r.disk.has("data/city-views/index.json") ? r.disk.json("data/city-views/index.json") : null }; };

test("City views: a whole one is copied with its picture, and the list says so", () => {
  const { code, index, disk } = copyViews(views({ sanbi: view("sanbi", { odd: "kept" }), cruro: view("cruro") }));
  assert.equal(code, 0);
  assert.deepEqual(index.views.map((v) => v.id), ["cruro", "sanbi"]);
  assert.deepEqual(index.types, [{ id: "pixel", name: "Pixel", filter: "crisp" }]);
  assert.equal(disk.json("data/city-views/sanbi.json").odd, "kept");
  assert.ok(disk.has("data/city-views/pixel/sanbi.png"));
});

test("City views: a broken one is left out, and the others still come", () => {
  const wrong = {
    a: view("b"), c: view("c", { format: 2 }), d: view("d", { size: [0, 5] }), e: view("e", { points: [{ id: "x", at: [101, 5] }] }),
    f: view("f", { pictures: { pixel: { file: "../../secret.png" } } }), g: view("g", { pictures: {} }), h: view("h", { exits: null })
  };
  const files = views({ ...wrong, good: view("good"), fake: view("fake") });
  files["pixel/fake.png"] = Buffer.from("<script>");
  const { code, index, out } = copyViews(files);
  assert.equal(code, 0);
  assert.deepEqual(index.views.map((v) => v.id), ["good"]);
  for (const id of [...Object.keys(wrong), "fake"]) assert.match(out, new RegExp(`Warning: ${id} is left out`));
});

test("City views: none at all when the list is odd", () => {
  for (const change of [{ format: 2, views: ["a"] }, { format: 1, views: ["../a"] }, { format: 1, views: [] }]) {
    const { code, index, out } = copyViews({ ...views({ a: view("a") }), "index.json": change });
    assert.deepEqual([code, index], [0, null]);
    assert.match(out, /none this deploy/);
  }
});

test("City views: a door stays only when it leads somewhere and back", () => {
  const door = (id, to, arrive) => ({ id, to, arrive, at: [1, 1] });
  const { index, out, disk } = copyViews(views(
    { sanbi: view("sanbi", { doors: [door("gate", "sanbi-castle", "hall"), door("cave", "deep", "up"), door("emb", "embassy", "front"), door("lost", "nowhere", "x")] }) },
    {
      "sanbi-castle": view("sanbi-castle", { of: "sanbi", side: "inside", doors: [door("hall", "sanbi", "gate"), door("attic", "sanbi", "no-such")], parent: "gone" }, "sides/"),
      deep: view("deep", { zone: "caves", side: "cavern", doors: [door("up", "sanbi", "cave")] }, "sides/"),
      embassy: view("embassy", { shared: true, side: "embassy", doors: [door("front", "back")] }, "sides/")
    }
  ));
  assert.deepEqual(disk.json("data/city-views/sanbi.json").doors.map((d) => d.id), ["gate", "emb"]);
  const castle = disk.json("data/city-views/sides/sanbi-castle.json");
  assert.deepEqual([castle.doors.map((d) => d.id), "parent" in castle], [["hall"], false]);
  assert.match(out, /the door lost is left out/);
  assert.doesNotMatch(out, /the door cave is left out/, "a view this site can't show yet is no mistake");
  assert.match(out, /Skipped.*deep \(cavern\)/);
  assert.deepEqual(index.sides.find((s) => s.id === "embassy").towns, [{ of: "sanbi", from: "sanbi", door: "emb" }]);
});

test("City views: a village that is only a spot in another's picture is listed there", () => {
  const spot = (id, ref) => ({ id, ref, kind: "village", at: [5, 5] });
  const { index } = copyViews(views({ bahyum: view("bahyum", { points: [spot("v1", "bahyum-village"), spot("v2", "cruro")] }), cruro: view("cruro") }));
  assert.deepEqual(index.views[0].holds, [{ id: "bahyum-village", spot: "v1" }]);
});

/* ---------------- the shared map ---------------- */
function atlas(change = {}) {
  const files = { map: ["map/vraki-map.js", "map/part.js", "map/words.json", "map/example.html", "data/map.json"], danger: [], travel: ["map/vraki-travel.js"], regions: [], clock: [], banners: ["data/b.webp"], towns: [], seasons: [], other: ["map/no.js"] };
  return {
    "map/index.json": { format: 1, official: { commit: "abc" }, files }, "map/vraki-map.js": 'import "./part.js";', "map/part.js": "1", "map/words.json": {}, "data/map.json": {},
    "map/vraki-travel.js": "", "data/b.webp": WEBP, "map/no.js": "", ...change
  };
}
const copyMap = (files) => runTool("shared-map.js", [folder(files).at], folder({ "data/vraki/old.txt": "from before" }));

test("The shared map: the groups this site shows, and nothing older", () => {
  const { code, disk, out } = copyMap(atlas());
  assert.equal(code, 0, out);
  const index = disk.json("data/vraki/index.json");
  assert.equal(index.commit, "abc");
  assert.deepEqual(index.save, ["map/vraki-map.js", "map/part.js", "map/words.json", "data/map.json", "map/vraki-travel.js"]);
  assert.deepEqual(index.pictures, ["data/b.webp"]);
  assert.deepEqual(["map/example.html", "map/no.js", "old.txt"].filter((f) => disk.has("data/vraki/" + f)), []);
});

test("The shared map: all or nothing", () => {
  const files = atlas(), odd = structuredClone(files["map/index.json"]);
  odd.files.map.push("../../etc.js");
  const wrong = {
    "a file that isn't there": { "map/vraki-map.js": 'import "./gone.js";' }, "another format": { "map/index.json": { format: 2, files: {} } }, "an odd name": { "map/index.json": odd },
    "no picture": { "data/b.webp": Buffer.from("x") }, "broken data": { "data/map.json": "{" }, "too big": { "map/part.js": " ".repeat(5e6 + 1) }
  };
  for (const [what, change] of Object.entries(wrong)) {
    const { code, disk, out } = copyMap(atlas(change));
    assert.deepEqual([code, disk.has("data/vraki")], [0, false], what);
    assert.match(out, /none this deploy/, what);
  }
});

/* ---------------- the glossaries ---------------- */
const LANGS = ["zh", "ja", "pt", "es", "ar", "ko"];
const glossaries = () => ({ "rules.json": { format: 1 }, "questions.json": {}, ...Object.fromEntries(LANGS.map((l) => [`glossary/${l}.json`, { format: 1, l }])) });

test("The glossaries: all of them, or the build stops", () => {
  const from = folder(glossaries()).at;
  const { code, disk } = runTool("glossary.js", [from]);
  assert.deepEqual([code, disk.json("i18n/.cache/atlas/glossary/ja.json").l], [0, "ja"]);
  const again = runTool("glossary.js", ["--if-missing", "/nowhere"], disk);
  assert.equal(again.code, 0, "they are here already");
  const broken = runTool("glossary.js", [folder({ ...glossaries(), "glossary/ko.json": { format: 2 } }).at]);
  assert.equal(broken.code, 1);
  assert.match(broken.out, /ko\.json has format 2/);
  assert.equal(broken.disk.has("i18n/.cache/atlas/rules.json"), false);
  assert.equal(runTool("glossary.js", ["/nowhere"]).code, 1);
});

/* ---------------- the circle counts ---------------- */
const TABLE = `# Maps

| From | To | Circles | Region | On the map |
|---|---|---|---|---|
| Forway | Sanbi | 4 | The Plains | Red |
| Triangle (by Sandwich) | Sanbi | 2 | The Plains | Yellow |
| Forway | Cruro | 9 | The Plains | Red |

| From | Heading | Circles to the edge |
|---|---|---|
| Sanbi | North | 3 |

| Other | Table | 4 |
|---|---|---|
| Forway | Sanbi | 4 |
`;
const LORE = {
  circles: [{ id: 1, look: "red", x: 1, y: 2 }, { id: 9, look: "blue", x: 3, y: 4 }],
  routes: [
    { from: "sanbi", to: "forway", circles: 5, look: "Deep red", ids: [1, 2, 3, 4, 5] }, { from: "triangle", to: "sanbi", via: "sandwich", circles: 2, look: "Yellow", ids: [6, 7] },
    { from: "triangle", to: "sanbi", circles: 8, look: "Green", ids: [1] }
  ],
  lanes: [{ from: "sanbi", heading: "north", circles: 4, ids: [1, 2, 3, 4] }, {}]
};
const counts = (cmd, lore = LORE) => runTool("world-map.js", [cmd], folder({ "Maps/README.md": TABLE, "data/world-map.json": lore }));

test("The circle counts: only the lore's numbers and looks are copied, each to its own road", () => {
  const { code, disk, out } = counts("sync"), md = disk.read("Maps/README.md");
  assert.equal(code, 0);
  assert.match(md, /^\| Forway \| Sanbi \| 5 \| The Plains \| Deep red \|$/m);
  assert.match(md, /^\| Triangle \(by Sandwich\) \| Sanbi \| 2 \| The Plains \| Yellow \|$/m);
  assert.match(md, /^\| Sanbi \| North \| 4 \|$/m);
  assert.ok(md.endsWith("| Other | Table | 4 |\n|---|---|---|\n| Forway | Sanbi | 4 |\n"), "another table stays");
  assert.match(out, /Forway → Cruro is in the route table but not in world-map\.json/);
  assert.match(out, /triangle → sanbi is in world-map\.json but not in the route table/);
  assert.match(out, /counts 8|Circles on no road or lane.*#9/);
  assert.match(runTool("world-map.js", ["sync"], disk).out, /already has/);
});

test("The circle counts: checking changes nothing", () => {
  const { code, disk, out } = counts("check");
  assert.deepEqual([code, disk.read("Maps/README.md")], [0, TABLE]);
  assert.match(out, /Forway → Sanbi: 4 circles in the route table, 5/);
  assert.match(out, /heading North: 3 circles to the edge in the route table, 4/);
  assert.equal(runTool("world-map.js", ["check"]).code, 0, "no lore file, nothing to check");
  assert.equal(runTool("world-map.js", ["nonsense"]).code, 1);
});
