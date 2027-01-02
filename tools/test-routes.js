/* The roads of the travel map (src/scripts/map-routes.js) and the rules' tables behind them (content.js): the fewest
   circles between two places, and what each circle on the way is. The roads are the campaign's own table; the lore
   site's numbers are a small made-up copy, because the real one only comes with the deploy. */
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "./fake-page.js";

const WORLD = {
  size: [4000, 2000],
  circles: [{ id: 1, look: "red" }, { id: 2, look: "teal" }, { id: 3, look: "deep blue" }, { id: 4, look: "yellow" }],
  routes: [{ from: "aa", to: "bb", ids: [1, 2] }, { from: "cc", to: "bb", via: "dd", ids: [4, 3, 2] }, { from: "cc", to: "bb", ids: [9, 9, 9, 9, 9] }],
  danger: { circles: { 1: [3, 1], 2: [1, 9, 2], 4: "no" }, hash: { bands: { circles: { 1: 2, 2: 7, 3: "1" } } } },
  zones: [{ table: "Desert", ids: [4] }, { table: "Nobody's Land", ids: [1] }, { ids: [2] }]
};
const serve = { "data/world-map.json": WORLD, "data/travel.json": { fares: { main: 2, other: 5, main_roads: [["bb", "aa"]] } } };
await openPage("tools/travel/", { entry: "travel", store: { role: "dm" }, serve });
const R = VW.routes, real = await VW.content.data();
const made = {
  regions: [{ id: "plains", name: "The Plains" }, { id: "desert", name: "Desert" }],
  map: { routes: [
    { from: "Aa", to: "Bb", circles: 2, region: "The Plains", look: "Red", via: "" }, { from: "Cc", to: "Bb", circles: 3, region: "Desert", look: "Yellow", via: "Dd" },
    { from: "Cc", to: "Bb", circles: 5, region: "Desert", look: "Yellow", via: "" }, { from: "Ee", to: "Ff", circles: 1, region: "", look: "", via: "" }
  ] }
};

test("The way with the fewest circles, over several roads and either way round", () => {
  const there = R.find(made, " aa", "CC"), back = R.find(made, "Cc", "Aa");
  assert.deepEqual([there.from, there.to, there.circles, back.circles], ["Aa", "Cc", 5, 5]);
  assert.deepEqual(there.legs.map((l) => [l.from, l.to, l.via, l.circles]), [["Aa", "Bb", "", 2], ["Bb", "Cc", "Dd", 3]], "the shorter of two roads between the same places");
  assert.deepEqual(back.legs.map((l) => l.from), ["Cc", "Bb"]);
});

test("No way: the same place, an unknown one, or one that no road joins", () => {
  for (const [a, b] of [["Aa", "Aa"], ["Aa", "Nowhere"], ["", ""], ["Aa", "Ee"]]) assert.equal(R.find(made, a, b), null, a + b);
});

test("On the real map every place can be reached from Forway, and no road is shorter than the way found", () => {
  for (const p of R.places(real)) {
    if (p === "Forway") continue;
    const way = R.find(real, "Forway", p);
    assert.ok(way, p);
    assert.equal(way.legs.reduce((n, l) => n + l.circles, 0), way.circles);
    for (let i = 1; i < way.legs.length; i++) assert.equal(way.legs[i].from, way.legs[i - 1].to);
  }
  for (const r of real.map.routes) assert.ok(R.find(real, r.from, r.to).circles <= r.circles, `${r.from} to ${r.to}`);
});

test("Every road of the real map has its encounter table", () => {
  for (const r of real.map.routes) assert.ok(R.regionId(real, r.region), `${r.from} to ${r.to}: ${r.region}`);
  assert.equal(R.regionId(made, "Nothing like it"), "");
  assert.equal(R.regionId(made, ""), "");
});

test("Each circle knows its number, its danger, its Hash band, its boat and its fare", async () => {
  const way = R.find(made, "Aa", "Cc"), list = R.toCircles(made, way, 3), w = await R.world();
  assert.equal(list.length, 5);
  assert.ok(list.every((c) => c.pace === 3) && new Set(list.map((c) => c.id)).size === 5);
  assert.deepEqual(R.circleIds(w, way), [1, 2, 3, 4], "a circle that two roads share is listed once");
  assert.ok(R.attachDanger(w, way, list, made, await R.fares()) > 0);
  assert.deepEqual(list.map((c) => [c.n, c.danger, c.hash, c.boat, c.fare, c.region]), [
    [1, [3, 1], 2, undefined, undefined, "plains"],
    [2, [1, 3, 2], undefined, true, 2, "plains"],
    [2, [1, 3, 2], undefined, true, 5, "desert"],
    [3, undefined, 1, true, 5, "desert"],
    [4, undefined, undefined, undefined, undefined, "desert"]
  ]);
});

test("How dangerous a circle is: the DM's word, then the worst of the map's, then low", () => {
  assert.equal(R.dangerLevel({ level: 2, danger: [3, 3] }), 2);
  assert.equal(R.dangerLevel({ level: 8 }), 3);
  assert.equal(R.dangerLevel({ danger: [1, 3] }), 3);
  assert.equal(R.dangerLevel({}), 1);
  assert.equal(R.dangerLevel(null), 1);
});

test("Without the lore site's map, a trip has circles and nothing else", () => {
  const way = R.find(made, "Aa", "Bb"), list = R.toCircles(made, way);
  assert.equal(R.attachDanger(null, way, list, made), 0);
  assert.deepEqual(R.circleIds(null, way), []);
  assert.deepEqual([list[0].pace, list[0].n], [2, undefined]);
});

test("The way in words: how many circles, days at each pace, and every road", () => {
  const box = document.createElement("div");
  box.innerHTML = R.describe(R.find(made, "Aa", "Cc"), made);
  const text = box.textContent.replace(/\s+/g, " ");
  assert.match(text, /Aa → Cc: 5 circles \(2 \+ 3\)/);
  assert.match(text, /5 days at Fast · 10 at Standard · 15 at Slow/);
  assert.equal(box.querySelectorAll("li").length, 2);
  assert.match(box.querySelectorAll("li")[1].textContent, /by Dd/);
});

test("The rules' tables: every creature once, and a page that isn't listed can't be read", async () => {
  assert.equal(new Set(real.creatures.map((c) => c.id)).size, real.creatures.length);
  assert.ok(real.creatures.every((c) => real.byId[c.id] === c && VW.content.has(c.source)));
  await assert.rejects(VW.content.getDoc("package.json"));
  assert.ok((await VW.content.getDocL("README.md")).startsWith("# "));
  assert.equal(await VW.content.data(), real, "the tables are read once");
});
