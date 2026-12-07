/* Checks the lore site's world-map.json against this repo's route table (issue #44).
   The road circles of the travel map are the series' official road tracking tool. Their X/Y, colour and number
   live in the HusbandOutWorld repo's content/world-map.json (published as
   https://www.husbandoutworld.com/data/world-map.json); the circle counts live here, in the "Route lengths"
   table of Maps/README.md. When a road changes, both change together, and this says where they disagree.

     node tools/world-map.js check [file]     (default: data/world-map.json)

   It reports, for every road and lane: a road in one place and not the other, a count that differs, and a
   road whose list of circle numbers in world-map.json isn't as long as its own count. Then the circles that are on no road or lane.
   It never fails the build: in GitHub Actions each finding is a warning on the run.

   To get a copy for the local site:
     mkdir -p data && curl -fsSL https://www.husbandoutworld.com/data/world-map.json -o data/world-map.json
   (data/ is not committed: the Pages workflow fetches a fresh copy on every deploy.) */
"use strict";
const fs = require("fs");
const path = require("path");
const P = require("../site/js/parse.js");

const ROOT = path.resolve(__dirname, "..");
const [cmd, file] = process.argv.slice(2);
if (cmd !== "check") {
  console.log("Usage: node tools/world-map.js check [data/world-map.json]");
  process.exit(cmd ? 1 : 0);
}
const src = path.resolve(file || path.join(ROOT, "data/world-map.json"));
let map;
try { map = JSON.parse(fs.readFileSync(src, "utf8")); } catch (e) {
  console.log(`No world map to check (${path.relative(ROOT, src) || src}): ${e.message}`);
  process.exit(0);
}
const ci = process.env.GITHUB_ACTIONS === "true";
const found = [];
const say = (msg) => { found.push(msg); console.log(ci ? `::warning title=World map vs route table::${msg}` : "  - " + msg); };

// world-map.json names places by id ("sweetlake"); the table by name ("SweetLake").
const key = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const pair = (a, b) => [key(a), key(b)].sort().join("|");
const { routes, edges } = P.parseRoutes(fs.readFileSync(path.join(ROOT, "Maps/README.md"), "utf8"));

const theirs = new Map((map.routes || []).map((r) => [pair(r.from, r.to), r]));
const ours = new Map(routes.map((r) => [pair(r.from, r.to), r]));
console.log(`Route table: ${routes.length} roads, ${edges.length} lanes off the map. world-map.json: ${theirs.size} roads, ${(map.lanes || []).length} lanes, ${(map.circles || []).length} circles.`);

routes.forEach((r) => {
  const t = theirs.get(pair(r.from, r.to));
  if (!t) return say(`${r.from} → ${r.to} is in the route table but not in world-map.json.`);
  if (t.circles !== r.circles) say(`${r.from} → ${r.to}: ${r.circles} circles in the route table, ${t.circles} in world-map.json.`);
  if ((t.ids || []).length !== t.circles) say(`${r.from} → ${r.to}: world-map.json counts ${t.circles} circles but lists ${(t.ids || []).length} circle numbers for it.`);
});
theirs.forEach((t, k) => { if (!ours.has(k)) say(`${t.from} → ${t.to} is in world-map.json but not in the route table.`); });

const lanes = (map.lanes || []).filter((l) => l.from);
edges.forEach((e) => {
  const l = lanes.find((x) => key(x.from) === key(e.from) && key(x.heading).startsWith(key(e.heading).slice(0, 4)));
  if (!l) return say(`The lane from ${e.from} heading ${e.heading} is in the route table but not in world-map.json.`);
  if (l.circles !== e.circles) say(`Lane from ${e.from} heading ${e.heading}: ${e.circles} circles to the edge in the route table, ${l.circles} in world-map.json.`);
  if ((l.ids || []).length !== l.circles) say(`Lane from ${e.from} heading ${e.heading}: world-map.json counts ${l.circles} circles to the edge but lists ${(l.ids || []).length} circle numbers for it.`);
});

const used = new Set();
(map.routes || []).concat(map.lanes || []).forEach((r) => (r.ids || []).forEach((id) => used.add(id)));
const loose = (map.circles || []).filter((c) => !used.has(c.id)).map((c) => `#${c.id} (${c.look}, x ${c.x}, y ${c.y})`);
if (loose.length) say(`Circles on no road or lane in world-map.json: ${loose.join(", ")}.`);

console.log(found.length ? `${found.length} to look at.` : "The route table and world-map.json agree.");
