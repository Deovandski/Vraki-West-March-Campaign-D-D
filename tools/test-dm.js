/* The DM's pages (src/scripts/dm.js): the party, the campaign, the creatures and the random tables. */
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, press, pick, type, submit, dice, settle } from "./fake-page.js";

const page = await openPage("tools/party/", { entry: "dm", store: { role: "dm", campaign: { date: { month: "Adrian", day: 85, year: 1042 }, heat: 1 } } });
const state = () => VW.store.state, c = () => state().campaign, data = await VW.content.data();
const show = async (tool) => { document.getElementById("main").dataset.tool = tool; await VW.app.render(); await settle(); };
const text = (what) => document.querySelector(what).textContent.replace(/\s+/g, " ").trim();
const rows = () => [...document.querySelectorAll("table.best tbody tr:not(.sb-row)")];

test("The party: who is there, their average level, and a rest for everyone", async () => {
  assert.match(text(".empty"), /No one in the party yet/);
  await press('[data-action="p-add"]');
  await pick('[data-action="p-pregen"]', "0");
  Object.assign(state().party[0], { level: 4, debt: 100, hp: 1, maxHp: 12 });
  Object.assign(state().party[1], { level: 1 });
  await VW.app.rerender();
  assert.match(text(".tool"), /2 on this trip · average level 2\.5 · 1 owe/);
  state().party[1].status = "away"; await VW.app.rerender();
  assert.match(text(".tool"), /1 on this trip · average level 4\.0/);
  await press('[data-action="p-rest"]');
  assert.equal(state().party[0].hp, 12);
  await press('[data-action="m-ex-set"][data-base="party.0"][data-n="1"]');
  assert.equal(state().party[0].exhaustion, 1);
});

test("The campaign's date goes on by a day, over the end of a year and back", async () => {
  await show("campaign");
  await press('[data-action="day"][data-d="1"]');
  assert.deepEqual(c().date, { month: "Asa", day: 1, year: 1043 });
  await press('[data-action="day"][data-d="-1"]');
  assert.deepEqual(c().date, { month: "Adrian", day: 85, year: 1042 });
  await type('[data-bind="campaign.date.day"]', "999");
  assert.equal(c().date.day, 85, "Adrian has 85 days");
});

test("Without the mood calculator the DM can still pick the castle's mood", async () => {
  assert.match(text("[data-mood-panel]"), /couldn't load/);
  assert.equal(document.querySelectorAll(".moods li").length, 5);
  await press('[data-action="mood"][data-n="4"]');
  assert.deepEqual([c().moodFrom, c().mood], ["dm", 4]);
  assert.equal(document.querySelector('[data-action="mood"][aria-pressed="true"]').dataset.n, "4");
  await press('[data-action="mood-from"][data-v="vraki"]');
  assert.equal(c().moodFrom, "vraki");
});

test("Heat: a patrol comes when the d6 is under it, and it never goes below none", async () => {
  await press('[data-action="c-heat"][data-d="1"]');
  dice(2); await press('[data-action="c-patrol"]'); assert.match(c().patrol, /d6 2 against Heat 2: no patrol/);
  dice(1); await press('[data-action="c-patrol"]'); assert.match(c().patrol, /a patrol finds them/);
  for (let i = 0; i < 4; i++) await press('[data-action="c-heat"][data-d="-1"]');
  assert.equal(c().heat, 0);
});

test("Reputation, for the campaign's factions and for one the DM adds", async () => {
  const f = data.factions[0];
  await press(`[data-action="rep"][data-f="${f}"][data-n="-2"]`);
  assert.equal(c().reputation[f], -2);
  document.getElementById("rep-new").value = " The <i>Cooks</i> ";
  await submit('form[data-action="rep-add"]');
  assert.equal(c().reputation["The <i>Cooks</i>"], 0);
  assert.equal(document.querySelectorAll(".reps li").length, data.factions.length + 1);
  assert.equal(document.querySelector(".reps i"), null);
  document.getElementById("rep-new").value = f;
  await submit('form[data-action="rep-add"]');
  assert.equal(c().reputation[f], -2, "adding one that is there doesn't clear it");
});

test("The session log: the newest first, and nothing empty", async () => {
  const add = async (who, what) => { document.getElementById("log-who").value = who; document.getElementById("log-what").value = what; await submit('form[data-action="log-add"]'); };
  await add("", "  "); assert.equal((c().log || []).length, 0);
  await add("Two", "Lost a boat"); await add("Three", "Found it");
  assert.deepEqual(c().log.map((e) => e.who), ["Three", "Two"]);
  assert.match(c().log[0].date, /Adrian 85th/);
  await press('[data-action="log-del"][data-i="0"]');
  assert.deepEqual(c().log.map((e) => e.who), ["Two"]);
});

test("The bestiary: weakest first, filtered by kind and by what one types", async () => {
  await show("bestiary");
  assert.equal(rows().length, data.creatures.length);
  const cr = rows().map((r) => r.children[1].textContent).map((s) => (s.includes("/") ? s.split("/")[0] / s.split("/")[1] : +s || 0));
  assert.deepEqual(cr, cr.slice().sort((a, b) => a - b));
  await press('[data-action="best-kind"][data-k="Fauna"]');
  assert.equal(rows().length, data.creatures.filter((x) => x.kind === "Fauna").length);
  await press('[data-action="best-kind"][data-k=""]');
  await type("#best-q", "ACID spray"); await new Promise((r) => setTimeout(r, 200)); await settle();
  assert.ok(rows().length >= 1 && rows().length < 10);
  assert.ok(rows().some((r) => /Sand Worm/.test(r.textContent)));
  await press('[data-action="best-open"][data-id="sand-worm"]');
  assert.match(text(".sb-row"), /Acid Spray/);
  await press('[data-action="best-open"][data-id="sand-worm"]');
  assert.equal(document.querySelector(".sb-row"), null);
});

test("A creature goes into the fight that is open in the travel planner, and nowhere else", async () => {
  assert.equal(document.querySelector('[data-action="best-add"]'), null);
  state().trips.push({ id: "t", name: "Trip", sel: "a:0:night", events: { "a:0:night": { type: "encounter" } }, circles: [] });
  state().currentTrip = "t"; await VW.app.rerender();
  await press('[data-action="best-add"][data-id="sand-worm"]'); await press('[data-action="best-add"][data-id="sand-worm"]');
  assert.deepEqual(state().trips[0].events["a:0:night"].combatants.map((x) => x.name), ["Sand Worm", "Sand Worm 2"]);
  assert.match(page.toasts.at(-1), /Sand Worm added to Trip/);
});

const results = () => [...document.querySelectorAll(".gen-results > li")].map((l) => l.textContent.replace(/\s+/g, " "));

test("A quest of each rank, and a board of four different ones", async () => {
  await show("tables");
  for (const rank of Object.keys(data.quests)) {
    await press(`[data-action="g-rank"][data-r="${rank}"]`);
    dice(20); await press('[data-action="g-quest"]');
    assert.ok(results()[0].includes(data.quests[rank][19].titleL), rank);
  }
  await press('[data-action="g-clear"]');
  dice(1, 1, 1, 2, 2, 3, 4); await press('[data-action="g-board"]');
  assert.equal(results().length, 4);
  assert.equal(new Set(results()).size, 4);
});

test("An encounter from the region's table, and the whole event roll with its danger", async () => {
  await press('[data-action="g-clear"]');
  const plain = (s) => s.replace(/\s+/g, " ");
  const r = data.regions.find((x) => x.id === "hifuna");
  await pick('[data-action="g-region"]', "hifuna");
  dice(3); await press('[data-action="g-enc"]');
  assert.ok(results()[0].includes(plain(VW.parse.stripMd(r.entries[2])).slice(0, 30)), results()[0]);
  dice(2, 1); await press('[data-action="g-event"]'); assert.match(results()[0], /Event: sign or omend6 2, d12 1/);
  dice(3); await press('[data-action="g-event"]'); assert.match(results()[0], /Event: nothing/);
  await pick('[data-action="g-level"]', "3"); await pick('[data-action="g-hash"]', "1"); await pick('[data-action="g-danger"]', true);
  assert.match(text(".gen-grid"), /Encounter on 1–4, sign on 5\./);
  dice(4, 1); await press('[data-action="g-event"]'); assert.match(results()[0], /Event: encounter/);
});

test("Every rumor can come up, and an offer of the Inside Job has all four parts", async () => {
  for (let n = 1; n <= data.rumors.length; n++) {
    dice(n); await press('[data-action="g-rumor"]');
    assert.ok(results()[0].length > 20 && results()[0].includes(`d${data.rumors.length} ${n}`), results()[0]);
  }
  for (const [g, cut, cargo, pay, says] of [[1, 1, 1, 1, /20%.*balls at a drop point/], [8, 6, 8, 6, /50%/]]) {
    dice(g, cut, cargo, pay); await press('[data-action="g-ij"]');
    assert.match(results()[0], says);
    assert.doesNotMatch(results()[0], /Go-between: \.|Cargo: \./);
  }
  assert.ok(results().length <= 30);
});

test("A player who opens a DM's page sees none of it", async () => {
  state().role = "player"; await show("bestiary");
  assert.equal(await VW.app.rerender(), undefined);
  state().party.length = 0;
  document.querySelector("[data-view]").innerHTML = "";
  await VW.app.render(); await settle();
  assert.equal(document.querySelector("[data-view]").innerHTML, "");
});
