/* Reading the rules' Markdown into what the tools use (src/lib/parse.js): first small pieces written here, then the
   campaign's own files, which have to come out whole whenever Deovandski changes a line. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as P from "../src/lib/parse.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const rules = (f) => read("D&D Campaign/" + f);

test("A heading's address has no marks, and one that was renamed keeps its old address", () => {
  assert.equal(P.slug("Nari’s *Bombs* & Gels!"), "naris-bombs-gels");
  assert.equal(P.slug("Ganyrami Bay Water"), "ganyrami-bay");
  assert.equal(P.slug("constructor"), "constructor");
});

test("Markdown's marks come off a text, and its words stay", () => {
  assert.equal(P.stripMd(" **Bold**, *slanted*, `2d6` and [a link](x.md) "), "Bold, slanted, 2d6 and a link");
  assert.equal(P.stripMd(null), "");
});

test("A beast: its defenses, its traits and its loot", () => {
  const [worm, ...rest] = P.parseBeasts("# Beasts\r\n\r\n## Sand Worm (CR ½, deadlier at night) — Desert\r\nLarge · AC 14 (16 dug in) · HP 110 · 30 ft · burrow 30 ft\r\n- **Bite.** +7 to hit, **3d8** piercing.\r\n- No name here\r\n- *Loot:* 2 [teeth](x.md)\r\n\r\n## Hash (template)\r\nAC 1\r\n\r\n## Not a creature\r\n");
  assert.deepEqual(rest, []);
  assert.equal(worm.name, "Sand Worm");
  assert.equal(worm.cr, "1/2");
  assert.equal(worm.crNote, "deadlier at night");
  assert.equal(worm.region, "Desert");
  assert.deepEqual([worm.size, worm.ac, worm.acNote, worm.hp, worm.speed], ["Large", 14, "16 dug in", 110, "30 ft, burrow 30 ft"]);
  assert.deepEqual(worm.traits.map((t) => [t.name, t.text]), [["Bite", "+7 to hit, 3d8 piercing."], ["", "No name here"]]);
  assert.equal(worm.loot, "2 teeth");
});

test("Two people in one heading, and one that borrows a 5e stat block", () => {
  const people = P.parsePeople("## Bandit (CR ⅛) / Bandit Captain (CR 2)\nUse the 5e blocks.\n- **Loyal.** To a point.\n\n## Clerk (CR 0) — use *Commoner*\n- **Queue.** Take a number.\n\n## Boss (CR 3) — Forway\nAC 15 · HP 70\n");
  assert.deepEqual(people.map((p) => [p.name, p.cr, p.ac, p.hp, p.statsFrom]), [
    ["Bandit", "1/8", 12, 11, "Bandit"], ["Bandit Captain", "2", 15, 65, "Bandit Captain"], ["Clerk", "0", 10, 4, "Commoner"], ["Boss", "3", 15, 70, undefined]
  ]);
  assert.equal(people[3].region, "Forway");
  assert.equal(people[1].traits[0].name, "Loyal");
});

test("Tables know the heading over them", () => {
  const [one, two] = P.parseTables("# First\n| A | B |\n|---|---|\n| 1 | 2 |\n| 3 |  |\n\n## **Second**\ntext\n| C |\n| --- |\n");
  assert.deepEqual(one, { heading: "First", head: ["A", "B"], rows: [["1", "2"], ["3", ""]] });
  assert.deepEqual(two, { heading: "Second", head: ["C"], rows: [] });
});

test("Encounters: the d12 tables, Hash by region and by band, and rumors with a range", () => {
  const e = P.parseEncounters("**Event roll (d6):** 1 = encounter\n\n| Region | Hash on a d100 |\n|---|---|\n| The Plains | 1–5 |\n| Nowhere | 1 |\n\n| Hash band | Name | Hash on a d100 |\n|---|---|---|\n| 1 | High | 1–25 |\n| 5 | None | 1 |\n\n## Region tables\n### The Plains (Forway, Fork Point)\n1. First\n3. Third\n\n## Rumors\n1. \"Heard *it*.\" 2–4. A calm day. 5. “Last.”\n");
  assert.equal(e.eventRoll, "1 = encounter");
  assert.equal(e.regions.length, 1);
  assert.deepEqual([e.regions[0].id, e.regions[0].places, e.regions[0].hash], ["the-plains", "Forway, Fork Point", 5]);
  assert.equal(e.regions[0].entries[2], "Third");
  assert.deepEqual(e.hashBands, { 1: 25, 5: 1 });
  assert.deepEqual([...e.rumors], ["Heard it.", "A calm day.", "A calm day.", "A calm day.", "Last."]);
  assert.deepEqual([...e.rumors.quoted], [true, false, false, false, true]);
});

test("Quests by rank, with one that fills several numbers", () => {
  const q = P.parseQuests("## Sample board\n### Pearl\n1–2. **Fish** — bring *ten*\n3. Just a line\n\n## Other\n### Gold\n1. no\n");
  assert.deepEqual(Object.keys(q), ["Pearl"]);
  assert.equal(q.Pearl[0], q.Pearl[1]);
  assert.deepEqual([q.Pearl[0].title, q.Pearl[0].text, q.Pearl[2].title, q.Pearl[2].text], ["Fish", "bring ten", "", "Just a line"]);
});

test("Routes: two roads between the same places, and the way off the map", () => {
  assert.deepEqual(P.splitVia("Triangle (by Sandwich)"), ["Triangle", "Sandwich"]);
  assert.deepEqual(P.splitVia("Triangle"), ["Triangle", ""]);
  const r = P.parseRoutes("| From | To | Circles | On the map | Encounter table |\n|---|---|---|---|---|\n| Forway | Triangle (by Sandwich) | **6** | Red | The Plains |\n| Forway | Nowhere | ? | | |\n\n| From | Heading | Circles to the edge |\n|---|---|---|\n| Hifuna | North | 3 |\n");
  assert.deepEqual(r.routes, [{ from: "Forway", to: "Triangle", via: "Sandwich", circles: 6, look: "Red", region: "The Plains" }]);
  assert.deepEqual(r.edges, [{ from: "Hifuna", heading: "North", circles: 3 }]);
});

test("Who shows up, and how many", () => {
  const creatures = [...P.parseBeasts(rules("Stat Blocks/Beasts.md")), ...P.parseFauna(rules("Stat Blocks/Fauna.md")), ...P.parsePeople(rules("Stat Blocks/People.md"))];
  const who = (text) => P.spawnsFor(text, creatures).map((s) => [s.count, s.ref.name, s.hash]);
  assert.deepEqual(who("A Bagarisa herd blocks the road (2d4 Bagarisa)"), [["2d4", "Bagarisa", false]]);
  assert.deepEqual(who("Blue Wozens checkpoint (1 boss + 1d4+2 bandits)"), [["1", "Bandit Captain", false], ["1d4+2", "Bandit", false]]);
  assert.deepEqual(who("A Hash sand worm"), [["1", "Sand Worm", true]]);
  assert.deepEqual(who("The sky is clear tonight"), []);
});

test("The campaign's stat blocks all have what a fight needs", () => {
  const beasts = P.parseBeasts(rules("Stat Blocks/Beasts.md")), fauna = P.parseFauna(rules("Stat Blocks/Fauna.md")), people = P.parsePeople(rules("Stat Blocks/People.md"));
  for (const list of [beasts, fauna, people]) assert.ok(list.length > 10);
  const all = [...beasts, ...fauna, ...people];
  assert.deepEqual(all.filter((c) => !(c.ac > 0 && c.hp > 0) || !/^(\d+|1\/[248])$/.test(c.cr)).map((c) => c.name), []);
  const ids = all.map((c) => P.slug(c.name));
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], "two creatures have one address");
});

test("The campaign's encounter tables are full, and so are its rumors", () => {
  const e = P.parseEncounters(rules("07 - Events & Encounters.md"));
  assert.ok(e.regions.length > 8);
  for (const r of e.regions) assert.equal(r.entries.filter(Boolean).length, 12, `${r.name} has a hole in its d12 table`);
  assert.equal([...e.rumors].filter(Boolean).length, 20);
  assert.deepEqual(Object.keys(e.hashBands), ["1", "2", "3", "4", "5"]);
  assert.ok(e.eventRoll.startsWith("1 = encounter"));
});

test("The campaign's quests, factions, moods and adventurers", () => {
  const quests = P.parseQuests(rules("06 - Quest Board.md"));
  assert.ok(Object.keys(quests).length > 2);
  for (const [rank, list] of Object.entries(quests)) assert.ok(list.length && [...list].every(Boolean), `${rank} has a hole`);
  assert.ok(P.parseFactions(rules("09 - Factions & Reputation.md")).length > 3);
  assert.deepEqual(P.parseMoods(rules("08 - Dangerous Places.md")).map((m) => P.stripMd(m.name)), ["Good Mood", "Restless", "Moody", "Bad Mood", "Furious"]);
  const dir = "D&D Campaign/Adventurers/";
  for (const f of fs.readdirSync(path.join(ROOT, dir)).filter((x) => x !== "README.md")) {
    const a = P.parseAdventurer(read(dir + f), dir + f);
    assert.equal(a.name, f.replace(/\.md$/, ""));
    assert.ok(a.hp > 1 && a.ac > 9 && a.sp > 0 && a.people && a.cls, `${a.name} misses something`);
    assert.deepEqual(Object.keys(a.abilities), ["STR", "DEX", "CON", "INT", "WIS", "CHA"]);
  }
});

test("The campaign's road table is readable from both ends", () => {
  const { routes, edges } = P.parseRoutes(read("Maps/README.md"));
  assert.ok(routes.length > 20 && edges.length);
  assert.deepEqual(routes.filter((r) => !r.from || !r.to || !r.region).map((r) => r.from + " " + r.to), []);
});
