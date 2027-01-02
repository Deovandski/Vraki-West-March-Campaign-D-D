/* An adventurer's card, the calculators and the handouts (src/scripts/tools.js), as a player uses them. */
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, press, pick, type, settle } from "./fake-page.js";

const page = await openPage("tools/mine/", { entry: "tools" });
const list = () => VW.store.state.player.characters, one = () => list()[0];
const text = (id) => document.getElementById(id).textContent.replace(/\s+/g, " ").trim();
const show = async (tool) => { document.getElementById("main").dataset.tool = tool; await VW.app.render(); await settle(); };
const M = VW.members;

test("A new adventurer, and one of the pre-made ones", async () => {
  await press('[data-action="pc-add"]');
  assert.deepEqual([one().level, one().hp, one().maxHp, one().status], [1, 10, 10, "ok"]);
  const all = (await VW.content.data()).adventurers;
  await pick("#pc-pregen", "2");
  assert.deepEqual([list()[1].name, list()[1].hp, list()[1].ac], [all[2].label, all[2].hp, all[2].ac]);
  assert.equal(document.querySelectorAll(".member").length, 2);
});

test("What is typed is kept, and a number is kept as a number", async () => {
  await type('[data-bind="player.characters.0.name"]', 'Ana "Two" <b>Knives</b>');
  await type('[data-bind="player.characters.0.level"]', "5");
  await type('[data-bind="player.characters.0.maxHp"]', "30");
  await type('[data-bind="player.characters.0.balls.amethyst"]', "4");
  assert.deepEqual([one().level, one().maxHp, one().balls.amethyst], [5, 30, 4]);
  assert.equal(document.getElementById("player-characters-0-name").value, 'Ana "Two" <b>Knives</b>');
  assert.equal(document.querySelector(".member b"), null);
});

test("Damage takes the temporary health first, and nobody has less than none", async () => {
  const mb = M.blankMember({ hp: 10, tempHp: 4 });
  M.damage(mb, 3); assert.deepEqual([mb.tempHp, mb.hp], [1, 10]);
  M.damage(mb, 5); assert.deepEqual([mb.tempHp, mb.hp, mb.status], [0, 6, "ok"]);
  M.damage(mb, 99); assert.deepEqual([mb.hp, mb.status], [0, "down"]);
  M.heal(mb, 2); assert.deepEqual([mb.hp, mb.status], [2, "ok"]);
  M.heal(mb, 99); assert.equal(mb.hp, mb.maxHp);
  const dead = M.blankMember({ hp: 0, status: "dead" });
  M.heal(dead, 5); assert.equal(dead.status, "dead", "healing doesn't bring back the dead");
});

test("The buttons on the card: damage, healing, Soul Points and exhaustion", async () => {
  Object.assign(one(), { hp: 30, sp: 2, maxSp: 3 }); await VW.app.rerender();
  const card = (action, more = "") => press(`[data-action="${action}"][data-base="player.characters.0"]${more}`);
  document.getElementById("player-characters-0-amt").value = "12";
  await card("m-dmg"); assert.equal(one().hp, 18);
  document.getElementById("player-characters-0-amt").value = "5";
  await card("m-heal"); assert.equal(one().hp, 23);
  await card("m-sp", '[data-d="1"]'); await card("m-sp", '[data-d="1"]'); assert.equal(one().sp, 3, "never over the most");
  await card("m-sp-set", '[data-n="3"]'); assert.equal(one().sp, 2, "a press on the last one takes it away");
  await card("m-ex-set", '[data-n="2"]'); assert.deepEqual([one().exhaustion, one().status], [2, "ok"]);
  await card("m-ex-set", '[data-n="6"]'); assert.equal(one().status, "dead", "the sixth level kills");
});

test("Back from the dead: one point of health, one more exhaustion and a debt by level", async () => {
  one().exhaustion = 1; one().debt = 50; await VW.app.rerender();
  assert.match(document.querySelector(".deathbox").textContent, /8 days/);
  await pick('[data-bind="player.characters.0.iced"]', true);
  assert.match(document.querySelector(".deathbox").textContent, /16 days/, "ice doubles the time");
  await press('[data-action="m-revive"]');
  assert.deepEqual([one().status, one().hp, one().exhaustion, one().debt], ["revived", 1, 2, 550]);
});

test("A long rest", () => {
  const mb = M.blankMember({ level: 5, hp: 1, maxHp: 30, tempHp: 3, sp: 0, maxSp: 9, exhaustion: 2, status: "down" });
  M.longRest(mb);
  assert.deepEqual([mb.hp, mb.tempHp, mb.sp, mb.exhaustion, mb.status], [30, 0, 4, 1, "ok"]);
  const away = M.blankMember({ hp: 1, status: "away" });
  M.longRest(away); assert.equal(away.hp, 1);
});

test("Nobody is removed without asking", async () => {
  page.yes = false; await press('[data-action="m-remove"][data-base="player.characters.1"]');
  assert.equal(list().length, 2);
  page.yes = true; await press('[data-action="m-remove"][data-base="player.characters.1"]');
  assert.deepEqual(list().map((m) => m.id), [one().id]);
  await press('[data-action="pc-rest"]');
  assert.equal(one().hp, 30);
});

test("Money: paid with the fewest balls", () => {
  const text = VW.calc.breakdownText;
  assert.equal(text(5551), "1 sapphire, 1 aquamarine, 1 amethyst, 1 pearl");
  assert.equal(text(0), "nothing");
  assert.equal(text(-3), "nothing");
  for (const n of [1, 49, 50, 499, 4999, 123456]) assert.equal(VW.calc.breakdown(n).reduce((s, x) => s + x.n * x.b.pearls, 0), n);
});

test("The proficiency bonus and what a tier costs", () => {
  assert.deepEqual([1, 4, 5, 8, 9, 13, 17, 20, 99].map(VW.calc.pb), [2, 2, 3, 3, 4, 5, 6, 6, 6]);
  assert.deepEqual([0, 1, 2, 3, 9].map(VW.calc.tierCost), [1, 1, 2, 4, 256]);
});

test("The calculators answer as one types", async () => {
  await show("calculators");
  await type('[data-bind="calc.money.amount"]', "3"); await pick('[data-bind="calc.money.unit"]', "aquamarine");
  assert.match(text("o-money"), /1,500 sp/);
  assert.match(text("o-money"), /fewest balls: 3 aquamarines\./);
  await type('[data-bind="calc.travel.circles"]', "3"); await pick('[data-bind="calc.travel.pace"]', "3"); await type('[data-bind="calc.travel.party"]', "2");
  assert.match(text("o-travel"), /One way ?9 days.*Round trip ?18 days.*deadline ?27 days.*36.*about 5 days/);
  await type('[data-bind="calc.revival.level"]', "50");
  assert.match(text("o-rev"), /23 days.*2,000 pearls/, "level 20 is the last one");
  await type('[data-bind="calc.pay.reward"]', "5"); await pick('[data-bind="calc.pay.unit"]', "pearl"); await type('[data-bind="calc.pay.size"]', "2");
  assert.match(text("o-pay"), /Each share ?2 pearls.*1 pearl left over.*keeps ?1 pearl; Forway takes 1.*1 pearl penalty/);
  await type('[data-bind="calc.soul.level"]', "9"); await type('[data-bind="calc.soul.con"]', "-5");
  assert.match(text("o-soul1"), /\+4, so maximum Soul Points are 1\. Regain 5/);
  await pick('[data-bind="calc.soul.tier"]', "4"); await type('[data-bind="calc.soul.stones"]', "0"); await type('[data-bind="calc.soul.sp"]', "5");
  assert.match(text("o-soul2"), /you're 3 short\. The biggest you can afford is Tier III/);
  await type('[data-bind="calc.soul.sp"]', "17");
  assert.match(text("o-soul2"), /cast it 2 times/);
});

test("Every handout has its picture, and the printable file is there", async () => {
  await show("handouts");
  const shown = [...document.querySelectorAll(".gallery a")];
  assert.ok(shown.length > 5);
  const fs = await import("node:fs"), { ROOT } = await import("./fake-page.js");
  for (const a of [...shown, document.querySelector('a[href$=".pdf"]')]) {
    const file = decodeURIComponent(new URL(a.getAttribute("href"), location.href).pathname).replace(/^.*?\/Handouts\//, "/Handouts/");
    assert.ok(fs.existsSync(ROOT + file), file);
  }
  assert.ok(shown.every((a) => a.querySelector(".g-title").textContent));
});
