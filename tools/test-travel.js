/* The travel planner (src/scripts/travel.js) on its real page, as a DM uses it: plan a trip, roll its shifts, run a
   fight, and print it. */
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, press, pick, type, dice, settle } from "./fake-page.js";

const party = [
  { id: "p1", name: "Sinoi", hp: 20, maxHp: 20, tempHp: 0, ac: 13, status: "active", conditions: "" },
  { id: "p2", name: "Away <one>", hp: 9, maxHp: 9, ac: 10, status: "away" }
];
const page = await openPage("tools/travel/", { entry: "travel", store: { role: "dm", party, campaign: { date: { month: "Asa", day: 84, year: 1042 }, heat: 2 } } });
const view = (what) => document.querySelector("[data-view]").querySelector(what);
const text = (what) => view(what).textContent.replace(/\s+/g, " ").trim();
const state = () => VW.store.state, trip = () => state().trips.find((t) => t.id === state().currentTrip);
const ev = () => trip().events[trip().sel];
const shift = (circle, day, name) => VW.travel.keyOf(trip().circles[circle].id, day, name);
const open = (circle, day, name) => press(`[data-action="pick-shift"][data-key="${shift(circle, day, name)}"]`);
const data = await VW.content.data();
const plains = data.regions.find((r) => r.id === "the-plains");

test("A new trip: three circles at two days each, from today's date in the campaign", async () => {
  assert.match(text(".empty"), /No trips yet/);
  await press('[data-action="trip-new"]');
  assert.deepEqual([trip().name, trip().from, trip().circles.length, VW.travel.dayList(trip()).length], ["Trip 1", "Forway", 3, 6]);
  assert.deepEqual([trip().start.month, trip().start.day], ["Asa", 84]);
  assert.equal(document.querySelectorAll('[data-action="pick-circle"]').length, 3);
});

test("The days of a trip go on into the next month, with the week's days", async () => {
  await pick('[data-bind$=".start.weekday"]', "Gannday");
  await press('[data-action="pick-circle"]');
  const days = [...document.querySelectorAll("[data-view] .shift")].length;
  assert.equal(days, 2 * 4, "each day of a circle has four shifts");
  const all = document.querySelector("[data-view]").textContent;
  assert.match(all, /Gannday/);
  assert.match(all, /Asa 85th/);
});

test("Circles and days can be added and taken away, but never the last one", async () => {
  await press('[data-action="circles"][data-d="1"]');
  assert.equal(trip().circles.length, 4);
  await press('[data-action="pace-all"][data-p="1"]');
  assert.deepEqual(trip().circles.map((c) => c.pace), [1, 1, 1, 1]);
  await press(`[data-action="pace"][data-cid="${trip().circles[0].id}"][data-p="3"]`);
  assert.equal(trip().circles[0].pace, 3);
  for (let i = 0; i < 5; i++) await press('[data-action="circles"][data-d="-1"]');
  assert.equal(trip().circles.length, 1);
});

test("The circles come from the map, and a place it doesn't know says so", async () => {
  await type('[data-bind$=".to"]', "Nowhere");
  await press('[data-action="trip-from-map"]');
  assert.match(page.toasts.at(-1), /No route on the map joins Forway and Nowhere/);
  await type('[data-bind$=".to"]', "sanbi");
  await press('[data-action="trip-from-map"]');
  const way = VW.routes.find(data, "Forway", "Sanbi");
  assert.equal(trip().circles.length, way.circles);
  assert.equal(trip().to, "Sanbi");
  assert.equal(trip().region, VW.routes.regionId(data, way.legs[0].region));
});

test("How a shift's d6 reads: an encounter on a low number, a sign on the next, and nothing after that", async () => {
  await pick('[data-bind$=".region"]', "the-plains");
  trip().circles.forEach((c) => { c.region = ""; c.pace = 1; });
  await open(0, 0, "night");
  dice(6); await press('[data-action="ev-roll"]');
  assert.deepEqual([ev().type, ev().roll], ["quiet", "d6 6"]);
  dice(2, 5); await press('[data-action="ev-roll"]');
  assert.deepEqual([ev().type, ev().roll, ev().entry, ev().combatants.length], ["omen", "d6 2, d12 5", 4, 0]);
  assert.match(ev().title, /^Sign of: /);
  dice(1, 1, 2, 3, 99); await press('[data-action="ev-roll"]');
  assert.equal(ev().type, "encounter");
  assert.equal(ev().title, VW.parse.stripMd(plains.entries[0]).split(" (")[0]);
  assert.equal(ev().combatants.length, 5, "2d4 showed 2 and 3");
  assert.equal(ev().roll, "d6 1, d12 1, d100 99");
  assert.equal(ev().combatants.some((c) => c.hash), false);
});

test("The danger of a circle, a dangerous trip and Hash water each make an encounter likelier", async () => {
  page.yes = true;
  const c = trip().circles[0];
  const until = async () => {   // the highest d6 that is still an encounter
    for (let n = 6; n > 0; n--) { dice(n, 6); await press('[data-action="ev-roll"]'); if (ev().type === "encounter") return n; }
  };
  assert.equal(await until(), 1);
  c.level = 3; assert.equal(await until(), 3);
  trip().danger = true; assert.equal(await until(), 4);
  c.hash = 1; assert.equal(await until(), 4, "never more than 4");
  Object.assign(c, { level: "", hash: 2 }); trip().danger = false; assert.equal(await until(), 2);
  c.hash = 1; assert.equal(await until(), 3);
  delete c.hash;
});

test("Hash creatures have twice the health, and one of them may be a legend", async () => {
  const plain = data.byId.bagarisa.hp;
  dice(1, 1, 1, 1, plains.hash, 1); await press('[data-action="ev-roll"]');
  assert.deepEqual(ev().combatants.map((c) => [c.hp, c.max, c.hash]), Array(2).fill([plain * 2, plain * 2, true]));
  assert.match(ev().roll, /Hash legend/);
  assert.match(ev().text, /a legend\.$/);
  dice(1, 1, 1, 1, plains.hash + 1); await press('[data-action="ev-roll"]');
  assert.equal(ev().combatants[0].hash, false);
});

test("A fight: who goes first, whose turn it is, and the round", async () => {
  await press('[data-action="cb-party"]');
  assert.equal(ev().combatants.filter((c) => c.partyId).length, 1, "who is away doesn't fight");
  dice(5, 15); await press('[data-action="cb-init"]');
  await type(`[data-bind$=".combatants.2.init"]`, "10");
  const names = [...document.querySelectorAll("#event-panel .init")].map((i) => i.value);
  assert.deepEqual(names, ["15", "10", "5"]);
  for (let i = 0; i < 3; i++) await press('[data-action="cb-next"]');
  assert.deepEqual([ev().turn, ev().round], [0, 2]);
  await press('[data-action="cb-reset"]');
  assert.deepEqual([ev().turn, ev().round], [0, 1]);
});

test("Damage and healing stay between 0 and the most one has, for the party too", async () => {
  const foe = ev().combatants[0], hit = async (i, what, n) => { const b = `[data-action="cb-${what}"][data-i="${i}"]`; document.getElementById(view(b).dataset.amt).value = n; await press(b); };
  await hit(0, "dmg", 3); assert.equal(foe.hp, foe.max - 3);
  await hit(0, "dmg", 999); assert.equal(foe.hp, 0);
  await hit(0, "heal", 999); assert.equal(foe.hp, foe.max);
  await hit(0, "dmg", -5); assert.equal(foe.hp, foe.max);
  await hit(2, "dmg", 7); assert.equal(state().party[0].hp, 13);
  await hit(2, "heal", 99); assert.equal(state().party[0].hp, 20);
});

test("Foes can be added, looked up and taken out", async () => {
  const before = ev().combatants.length;
  await pick("#cb-pick", "sand-worm");
  await type("#cb-count", "2");
  await press('[data-action="cb-add"]');
  assert.deepEqual(ev().combatants.slice(before).map((c) => [c.name, c.hp]), [["Sand Worm 1", data.byId["sand-worm"].hp], ["Sand Worm 2", data.byId["sand-worm"].hp]]);
  await press(`[data-action="cb-show"][data-id="${ev().combatants.at(-1).id}"]`);
  assert.match(text("#event-panel"), /Acid Spray/);
  await press('[data-action="cb-custom"]');
  assert.equal(ev().combatants.at(-1).name, "New foe");
  await press(`[data-action="cb-remove"][data-i="${ev().combatants.length - 1}"]`);
  assert.equal(ev().combatants.length, before + 2);
});

test("What a DM types is shown as it was typed, never as a part of the page", async () => {
  await type("#ev-title", "<img src=x onerror=alert(1)>");
  assert.equal(document.querySelector("#event-panel img"), null);
  assert.equal(document.getElementById("ev-title").value, "<img src=x onerror=alert(1)>");
});

test("A shift with a fight isn't rolled again without asking", async () => {
  page.yes = false;
  const was = ev();
  await press('[data-action="ev-roll"]');
  assert.equal(ev(), was);
  assert.match(page.asked.at(-1), /Replace this shift's event/);
  page.yes = true;
});

test("An entry can be picked from another region's table", async () => {
  await pick('[data-action="ev-region"]', "hifuna");
  assert.deepEqual([ev().region, ev().entry], ["hifuna", null]);
  page.yes = true;
  await pick('[data-action="ev-entry"]', "0");
  assert.equal(ev().entry, 0);
  assert.equal(ev().text, VW.parse.stripMd(data.regions.find((r) => r.id === "hifuna").entries[0]));
  dice(4); await press('[data-action="ev-d12"]');
  assert.deepEqual([ev().region, ev().entry], ["hifuna", 3]);
});

test("Each kind of event, and clearing one", async () => {
  await press('[data-action="ev-clear"]');
  assert.equal(ev(), undefined);
  await press('[data-action="ev-type"][data-type="custom"]');
  assert.deepEqual([ev().type, ev().title], ["custom", ""]);
  await press('[data-action="ev-type"][data-type="quiet"]');
  assert.equal(ev().title, "Quiet");
  await press('[data-action="ev-type"][data-type=""]');
  assert.equal(ev(), undefined);
});

test("The Inside Job: what the go-between offers, and the patrol that Heat brings", async () => {
  await press('[data-action="ev-type"][data-type="insidejob"]');
  dice(1); await press('[data-action="ij"][data-k="gobetween"]');
  assert.match(ev().ij.gobetween, /^1\. \S/);
  dice(6); await press('[data-action="ij"][data-k="cut"]');
  assert.match(ev().ij.cut, /^d6 6: \d+% of the cargo's value/);
  dice(8); await press('[data-action="ij"][data-k="cargo"]');
  assert.match(ev().ij.cargo, /^8\. \S/);
  await press('[data-action="ij"][data-k="value"]');
  assert.match(ev().ij.value, / = [\d,]+/);
  dice(5); await press('[data-action="ij"][data-k="pay"]');
  assert.match(ev().ij.pay, /goods from the cargo/);
  await type("#ij-mod", "2");
  dice(7); await press('[data-action="ij"][data-k="deal"]');
  assert.match(ev().ij.deal, /^d10 7 \+ 2 = 9: \S/);
  await press('[data-action="heat"][data-d="1"]');
  assert.equal(state().campaign.heat, 3);
  dice(3); await press('[data-action="patrol"]');
  assert.match(ev().ij.patrol, /no patrol today/);
  dice(2); await press('[data-action="patrol"]');
  assert.match(ev().ij.patrol, /a patrol finds them/);
});

test("Rolling the empty shifts leaves the ones that have something", async () => {
  const kept = ev();
  await press('[data-action="autofill"]');
  assert.equal(ev(), kept);
  assert.equal(Object.keys(trip().events).length, trip().circles.length * 2, "the two dark shifts of every day");
  await press('[data-action="autofill"]');
  assert.match(page.toasts.at(-1), /already has one/);
});

test("One roll for each circle, and the offer at departure of an escort", async () => {
  await press('[data-action="clear-events"]');
  assert.deepEqual(trip().events, {});
  trip().mode = "circle"; trip().escort = true; trip().valuable = true;
  dice(2); await press('[data-action="autofill"]');
  assert.deepEqual(trip().departure, { d6: 2, offer: true });
  assert.equal(trip().events[shift(0, 0, "morning")].type, "insidejob");
  for (const c of trip().circles) assert.equal(Object.keys(trip().events).filter((k) => k.startsWith(c.id + ":")).length, 1);
  await press('[data-action="dep-clear"]');
  assert.equal(trip().departure, null);
});

test("The last circle isn't taken with its events unless the DM says so", async () => {
  const n = trip().circles.length, events = Object.keys(trip().events).length;
  page.yes = false; await press('[data-action="circles"][data-d="-1"]');
  assert.equal(trip().circles.length, n);
  page.yes = true; await press('[data-action="circles"][data-d="-1"]');
  assert.deepEqual([trip().circles.length, Object.keys(trip().events).length], [n - 1, events - 1]);
});

test("The printed trip: every circle, who is in the party, and the foes with room for their health", async () => {
  const box = document.createElement("main");
  box.id = "main"; box.dataset.tool = "trip-print"; box.innerHTML = "<div data-view></div>";
  document.getElementById("main").replaceWith(box);
  dice(1, 1, 2, 2, 99);
  const key = shift(1, 0, "graveyard");
  trip().events = { [key]: { type: "encounter", title: "Herd", text: "They block the road", notes: "Loud", region: "the-plains", combatants: [{ id: "k1", name: "Bagarisa 1", ref: "bagarisa", ac: 11, hp: 3, max: 30 }], round: 1, turn: 0 } };
  await VW.app.render(); await settle();
  assert.equal(box.querySelectorAll(".ps-circle").length, trip().circles.length);
  assert.match(box.querySelector(".ps-foes").textContent, /Bagarisa 1\s*11\s*30/);
  assert.match(box.textContent, /Sinoi/);
  assert.doesNotMatch(box.textContent, /Away/);
  const blank = box.querySelectorAll(".ps-blank").length;
  await pick('[data-bind="printOpts.empty"]', false);
  assert.ok(blank > 0);
  assert.equal(box.querySelectorAll(".ps-blank").length, 0);
  await press('[data-action="print"]');
  assert.equal(page.printed, 1);
});

test("A second trip, going from one to the other, and deleting", async () => {
  const first = trip().id;
  await VW.travel.planRoute(data, VW.routes.find(data, "Forway", "Tolerideme"));
  assert.equal(state().trips.length, 2);
  assert.equal(trip().name, "Forway to Tolerideme");
  await pick('[data-action="trip-pick"]', first);
  assert.equal(state().currentTrip, first);
  document.getElementById("main").dataset.tool = "travel";
  await VW.app.render(); await settle();
  await press('[data-action="trip-delete"]');
  assert.deepEqual([state().trips.length, trip().name], [1, "Forway to Tolerideme"]);
});
