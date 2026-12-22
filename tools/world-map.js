/* The lore site's world-map.json and this repo's route table (issues #44, #55).
   The road circles are the series' official road tracking tool, and their source of truth is the HusbandOutWorld
   repo's content/world-map.json (published as https://www.husbandoutworld.com/data/world-map.json): every circle's
   X/Y, colour and number, and every road's circles. The "Route lengths" and "Off the edge" tables of Maps/README.md
   take their circle counts from it, and the route tables' "On the map" words (each road's "look", issue #82); never
   change either there by hand.

     node tools/world-map.js sync [file]      copy the file's counts and looks into Maps/README.md (default: data/world-map.json)
     node tools/world-map.js check [file]     only say where they disagree

   The Pages workflow runs sync before it builds anything, so the site always shows the lore file's counts; running
   it here and committing the table keeps the repo's copy (and what reads it, like Sinoi the Fisherman) the same.

   Two roads between the same two places are told apart by the place one of them passes: world-map.json gives it
   as "via" ("sandwich") and the table writes it in the From cell, "Triangle (by Sandwich)" (issue #64). A road is
   matched by its two ends and its via, so each row gets its own road's count.

   check reports, for every road and lane: a road in one place and not the other, a count that differs, and a
   road whose list of circle numbers in world-map.json isn't as long as its own count. Then the circles that are on no road or lane.
   Neither fails the build: in GitHub Actions each finding is a warning on the run (sync reports only what it
   couldn't copy, like a road that's in one place and not the other).

   To get a copy for the local site:
     mkdir -p data && curl -fsSL https://www.husbandoutworld.com/data/world-map.json -o data/world-map.json
   (data/ is not committed: the Pages workflow fetches a fresh copy on every deploy.) */
"use strict";
const fs = require("fs");
const path = require("path");
const P = require("../site/js/parse.js");

const ROOT = path.resolve(__dirname, "..");
const [cmd, file] = process.argv.slice(2);
if (cmd !== "check" && cmd !== "sync") {
  console.log("Usage: node tools/world-map.js sync|check [data/world-map.json]");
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

// world-map.json names places by id ("sweetlake"); the table by name ("Sweetlake").
const key = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
// A road is its two ends (either way round) and the place it goes by, if two roads join the same places.
const pair = (a, b, via) => [key(a), key(b)].sort().join("|") + "|" + key(via);
const roadOf = (r) => pair(r.from, r.to, r.via);
const named = (r) => `${r.from} → ${r.to}${r.via ? ` (by ${r.via})` : ""}`;
const MD = path.join(ROOT, "Maps/README.md");
const lanesOf = (map) => (map.lanes || []).filter((l) => l.from);
const laneFor = (lanes, from, heading) => lanes.find((x) => key(x.from) === key(from) && key(x.heading).startsWith(key(heading).slice(0, 4)));

if (cmd === "sync") {
  // Rewrites only the Circles cell (and a road's "On the map" cell) of rows whose road or lane is in the file with
  // another count (or look).
  const theirsBy = new Map((map.routes || []).map((r) => [roadOf(r), r]));
  const lanes = lanesOf(map);
  let table = null, lookCol = -1, changed = 0;
  const lines = fs.readFileSync(MD, "utf8").split("\n").map((line) => {
    if (!/^\|/.test(line)) { table = null; return line; }
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (!table) {   // the header row says which table this is
      const h = cells.map((c) => c.toLowerCase());
      table = h[0] === "from" && h[1] === "to" && /^circles/.test(h[2]) ? "routes" : h[0] === "from" && h[1] === "heading" && /edge/.test(h[2]) ? "lanes" : "other";
      lookCol = h.findIndex((c) => /on the map/.test(c));
      return line;
    }
    if (table === "other" || /^-+$/.test(cells[0].replace(/:/g, ""))) return line;
    const ends = () => { const [a, v1] = P.splitVia(cells[0]), [b, v2] = P.splitVia(cells[1]); return pair(a, b, v1 || v2); };
    const t = table === "routes" ? theirsBy.get(ends()) : laneFor(lanes, cells[0], cells[1]);
    const n = parseInt(cells[2], 10);
    if (!t || !Number.isFinite(n)) return line;
    const look = lookCol >= 0 && t.look && cells[lookCol] !== t.look;
    if (t.circles === n && !look) return line;
    if (t.circles !== n) { console.log(`  ${cells[0]} → ${cells[1]}: ${n} → ${t.circles}`); cells[2] = String(t.circles); }
    if (look) { console.log(`  ${cells[0]} → ${cells[1]}: "${cells[lookCol]}" → "${t.look}"`); cells[lookCol] = t.look; }
    changed++;
    return "| " + cells.join(" | ") + " |";
  });
  if (changed) fs.writeFileSync(MD, lines.join("\n"));
  console.log(changed ? `Copied ${changed} row${changed === 1 ? "" : "s"} (counts and looks) from world-map.json into Maps/README.md.` : "Maps/README.md already has world-map.json's circle counts and looks.");
}

const { routes, edges } = P.parseRoutes(fs.readFileSync(MD, "utf8"));

const theirs = new Map(), twice = new Set();
(map.routes || []).forEach((r) => { if (theirs.has(roadOf(r))) twice.add(named(r)); theirs.set(roadOf(r), r); });
twice.forEach((n) => say(`world-map.json has two roads ${n}: give one a "via" (a place it passes) so the table can tell them apart.`));
const ours = new Map(routes.map((r) => [roadOf(r), r]));
console.log(`Route table: ${routes.length} roads, ${edges.length} lanes off the map. world-map.json: ${theirs.size} roads, ${(map.lanes || []).length} lanes, ${(map.circles || []).length} circles.`);

routes.forEach((r) => {
  const t = theirs.get(roadOf(r));
  if (!t) return say(`${named(r)} is in the route table but not in world-map.json.`);
  if (t.circles !== r.circles) say(`${named(r)}: ${r.circles} circles in the route table, ${t.circles} in world-map.json.`);
  if (t.look && r.look !== t.look) say(`${named(r)}: "${r.look}" on the map in the route table, "${t.look}" in world-map.json.`);
  if ((t.ids || []).length !== t.circles) say(`${named(r)}: world-map.json counts ${t.circles} circles but lists ${(t.ids || []).length} circle numbers for it.`);
});
theirs.forEach((t, k) => { if (!ours.has(k)) say(`${named(t)} is in world-map.json but not in the route table.`); });

const lanes = lanesOf(map);
edges.forEach((e) => {
  const l = laneFor(lanes, e.from, e.heading);
  if (!l) return say(`The lane from ${e.from} heading ${e.heading} is in the route table but not in world-map.json.`);
  if (l.circles !== e.circles) say(`Lane from ${e.from} heading ${e.heading}: ${e.circles} circles to the edge in the route table, ${l.circles} in world-map.json.`);
  if ((l.ids || []).length !== l.circles) say(`Lane from ${e.from} heading ${e.heading}: world-map.json counts ${l.circles} circles to the edge but lists ${(l.ids || []).length} circle numbers for it.`);
});

const used = new Set();
(map.routes || []).concat(map.lanes || []).forEach((r) => (r.ids || []).forEach((id) => used.add(id)));
const loose = (map.circles || []).filter((c) => !used.has(c.id)).map((c) => `#${c.id} (${c.look}, x ${c.x}, y ${c.y})`);
if (loose.length) say(`Circles on no road or lane in world-map.json: ${loose.join(", ")}.`);

console.log(found.length ? `${found.length} to look at.` : "The route table and world-map.json agree.");
