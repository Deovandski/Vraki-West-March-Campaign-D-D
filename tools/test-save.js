/* The dice and the save (src/scripts/core.js). A DM's campaign lives in this save and nowhere else, so an old one, a
   broken one and one from a stranger all have to open without harm. */
import test from "node:test";
import assert from "node:assert/strict";
import { openHtml, dice, settle } from "./fake-page.js";

const KEY = "vraki-west-march:v1", OLD = KEY + ":unreadable";
const page = await openHtml('<!doctype html><html><head></head><body><div id="toast"></div></body></html>');
await import("../src/scripts/core.js");
const { store, util } = VW, roll = VW.dice.roll;
const open = (raw) => { localStorage.clear(); if (raw != null) localStorage.setItem(KEY, typeof raw === "string" ? raw : JSON.stringify(raw)); return store.load(); };
const file = (data) => JSON.stringify({ app: "vraki-west-march", version: 1, ...data });

test("Dice add up, and the ones dropped don't count", () => {
  dice(3, 5); assert.equal(roll("2d6 + 3").total, 11);
  dice(20); assert.equal(roll("D20−1").total, 19);
  dice(2, 6, 1, 4); const four = roll("4d6kh3");
  assert.equal(four.total, 12);
  assert.equal(VW.dice.describe(four), "4d6kh3 [2, 6, 4; dropped 1]");
  dice(7, 15); assert.equal(roll("2d20kl1").total, 7);
  dice(100); assert.equal(roll("d%").total, 100);
  dice(4, 6); assert.equal(roll("10 - d4 + 1d6").total, 12);
});

test("A roll that isn't one says so, and a tool takes it as 0", () => {
  for (const bad of ["", "sword", "2d", "d6+", "2d6kh", "1;2"]) { assert.throws(() => roll(bad), Error, bad); assert.equal(VW.dice.rollTotal(bad), 0); }
});

test("No roll is too big for the page", () => {
  const r = roll("99999d99999");
  assert.equal(r.parts[0].rolls.length, 200);
  assert.ok(r.parts[0].rolls.every((n) => n >= 1 && n <= 1000));
  assert.equal(VW.dice.die(1), 1);
});

test("Every side of a die comes up, and no other number", () => {
  const seen = new Set(Array.from({ length: 2000 }, () => VW.dice.die(6)));
  assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5, 6]);
});

test("Small helpers", () => {
  assert.equal(util.esc(`<a b="c">&'`), "&lt;a b=&quot;c&quot;&gt;&amp;&#39;");
  assert.deepEqual([util.num("3.5"), util.num("x"), util.num("", 7), util.clamp(9, 1, 5), util.encPath("a b/c"), util.plural(2, "day")], [3.5, 0, 7, 5, "a%20b/c", "2 days"]);
  assert.notEqual(util.uid("t"), util.uid("t"));
});

test("A first visit starts empty, as a player", () => {
  const s = open(null);
  assert.deepEqual([s.role, s.trips, s.party, s.campaign.moodFrom], ["player", [], [], "vraki"]);
  assert.equal(store.unreadable, null);
});

test("An old save gets what it lacks, and loses nothing it had", () => {
  const s = open({ app: "vraki-west-march", version: 1, role: "dm", trips: [{ id: "t1", name: "North", circles: [{ id: "c1" }, null], events: { a: { title: "Ambush" }, b: null } }], campaign: { name: "Ours", heat: 3 } });
  assert.equal(s.campaign.name, "Ours");
  assert.equal(s.campaign.heat, 3);
  assert.deepEqual(s.campaign.date, { month: "Moacir", day: 1, year: 1042 });
  assert.deepEqual(s.trips[0].circles, [{ id: "c1" }]);
  assert.deepEqual(s.trips[0].events, { a: { title: "Ambush", combatants: [] } });
});

test("The six moods of an old save become the lore's five", () => {
  const mood = (campaign) => { const c = open({ campaign }).campaign; return [c.moodFrom, c.mood]; };
  assert.deepEqual(mood({ mood: 6 }), ["dm", 5]);
  assert.deepEqual(mood({ mood: 3 }), ["dm", 3]);
  assert.deepEqual(mood({ mood: 1, moodLog: ["rolled"] }), ["dm", 1]);
  assert.deepEqual(mood({ mood: 1 }), ["vraki", 1]);
  assert.deepEqual(mood({ mood: 4, moodFrom: "real" }), ["real", 4]);
});

test("A save that can't be read is kept aside before a new one is written over it", () => {
  open('{"role":"dm","trips":[{"na');
  assert.equal(store.state.role, "player");
  store.save(true);
  assert.equal(localStorage.getItem(OLD), '{"role":"dm","trips":[{"na');
  assert.equal(store.unreadable, '{"role":"dm","trips":[{"na');
  store.exportUnreadable();
  assert.equal(page.downloads.length, 1);
});

test("Any shape of nonsense opens as a campaign", () => {
  for (const raw of ["null", "3", '"x"', "[]", '{"trips":3,"party":{"a":1},"campaign":[],"player":null,"diceLog":"x"}', '{"campaign":{"cityPins":{"forway":5},"date":"x"}}']) {
    const s = open(raw);
    for (const list of [s.trips, s.party, s.diceLog, s.player.characters, s.campaign.log]) assert.ok(Array.isArray(list), raw);
    assert.equal(s.campaign.date.year, 1042, raw);
  }
});

test("A file from somebody else can't bring code into the page", () => {
  open(null);
  const s = store.importText('{"app":"vraki-west-march","__proto__":{"bad":1},"trips":[{"id":"\\"><img onerror=x>","name":"<b>Ours</b>","events":{}}],"campaign":{"reputation":{"<Forway>":2}}}');
  assert.equal(s.trips[0].id, "img onerror=x");
  assert.equal(s.trips[0].name, "<b>Ours</b>", "what people type stays, and is escaped where it is shown");
  assert.equal(s.bad, undefined);
  assert.deepEqual(s.campaign.reputation, { "<Forway>": 2 });
});

test("A file that isn't a save changes nothing", () => {
  open({ role: "dm" });
  for (const bad of ["{", "null", '{"app":"other"}']) assert.throws(() => store.importText(bad), Error);
  assert.equal(store.state.role, "dm");
});

test("What is exported opens again just the same", async () => {
  open(file({ role: "dm", party: [{ id: "p1", name: "Sinoi" }], campaign: { name: "The Deep / North" } }));
  store.exportFile();
  const before = structuredClone(store.state);
  const text = await page.downloads.at(-1).text();
  store.reset();
  assert.deepEqual(store.state.party, []);
  assert.equal(store.state.role, "dm", "starting over keeps you the DM");
  assert.deepEqual(structuredClone(store.importText(text)).party, before.party);
});

test("Saving waits a moment, and leaving the page doesn't lose what was typed", () => {
  open(null);
  let told = 0;
  store.onSave(() => told++);
  store.setPath("campaign.notes", "Remember the bridge");
  store.save();
  assert.equal(localStorage.getItem(KEY), null);
  dispatchEvent(new Event("pagehide"));
  assert.equal(JSON.parse(localStorage.getItem(KEY)).campaign.notes, "Remember the bridge");
  assert.equal(told, 1);
  store.flush();
  assert.equal(told, 1, "nothing was waiting any more");
});

test("A browser that keeps nothing says so", () => {
  const was = localStorage.setItem;
  localStorage.setItem = () => { throw new Error("full"); };
  store.save(true);
  assert.equal(store.storageOk, false);
  localStorage.setItem = was;
  store.save(true);
  assert.equal(store.storageOk, true);
});

test("A place in the save is found by its path, and made when it's missing", () => {
  const to = {};
  store.setPath("a.b.c", 1, to);
  assert.deepEqual(to, { a: { b: { c: 1 } } });
  assert.equal(store.getPath("a.b.c", to), 1);
  assert.equal(store.getPath("a.x.c", to), undefined);
});

test("A path never leads out of the save", () => {
  const to = {};
  for (const path of ["__proto__.odd", "constructor.prototype.odd", "a.__proto__.odd", "a.__proto__"]) store.setPath(path, { odd: 1 }, to);
  assert.equal({}.odd, undefined);
  assert.equal(Object.getPrototypeOf(to.a), Object.prototype);
  assert.deepEqual(to, { a: {} });
});

test("Another site's file that is missing can be asked for again", async () => {
  await assert.rejects(VW.loadOnce("Nothing", "/data/nothing.js", "/data/nothing.css"));
  assert.equal(document.querySelector('link[href="/data/nothing.css"]'), null);
  globalThis.Nothing = 1;
  assert.equal(await VW.loadOnce("Nothing", "/data/nothing.js", "/data/nothing.css"), 1);
});

test("A short message shows, and a page without a place for it is fine", async () => {
  VW.toast("Saved <b>", "error");
  assert.equal(document.getElementById("toast").textContent, "Saved <b>");
  assert.equal(document.getElementById("toast").className, "toast show error");
  await settle();
  document.getElementById("toast").remove();
  VW.toast("Nobody sees this");
});
