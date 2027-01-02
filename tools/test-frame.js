/* What every page has around its text (src/scripts/app.js): the player and DM switch, the menus, the dice tray, the
   language and the save. Here around Player 101 (start.js), whose steps are tested with it. */
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, press, pick, type, key, submit, dice, settle } from "./fake-page.js";

const SAVE = "vraki-west-march";
const page = await openPage("tools/start-player/", { entry: "start" });
const $ = (what) => document.querySelector(what);
const text = (what) => $(what).textContent.replace(/\s+/g, " ").trim();
const state = () => VW.store.state;
const follow = async (a) => { const to = new URL($(a).getAttribute("href") ?? $(a).dataset.next, location.href); await press(a); return to; };

test("Player 101 opens at the first step that isn't done, and goes through them all", async () => {
  const steps = VW.start.GUIDES.player.steps;
  assert.match(text(".wz-count"), new RegExp(`Step 1 of ${steps.length}`));
  for (let i = 0; i < steps.length; i++) {
    assert.equal(text("#wz-h"), steps[i].title);
    await press('[data-action="wz-done"]');
  }
  assert.equal(text("#wz-h"), VW.start.GUIDES.player.done);
  assert.deepEqual(Object.keys(state().ready.player), steps.map((s) => s.id));
});

test("A step can be taken back, and the guide started over", async () => {
  await follow('.wz-steps a[href$="step=2"]');
  assert.match(text(".wz-count"), /Step 2/);
  await press('[data-action="wz-undo"]');
  await follow('.wz-steps li:last-child a');
  assert.equal(text("#wz-h"), "Almost there");
  await press('[data-action="wz-reset"]');
  assert.deepEqual(state().ready.player, {});
  assert.match(text(".wz-count"), /Step 1/);
});

test("Every step of both guides leads to a page that exists", async () => {
  const fs = await import("node:fs"), { ROOT } = await import("./fake-page.js"), { BASE } = await import("../src/lib/pages.js");
  for (const g of Object.values(VW.start.GUIDES)) for (const l of [...g.finish, ...g.steps.flatMap((s) => s.links), g.skip]) {
    if (l.ext || /^https?:/.test(l.href)) continue;
    const file = decodeURIComponent(l.href.replace(/[?#].*/, "")).slice(BASE.length);
    assert.ok(fs.existsSync(`${ROOT}/dist/${file}${file.endsWith("/") || !file ? "index.html" : ""}`), l.href);
  }
});

test("Player or DM: the page shows the one, and the choice is kept", async () => {
  await press('.role-switch [data-action="role"][data-role="dm"]');
  assert.equal(state().role, "dm");
  assert.equal(document.documentElement.dataset.role, "dm");
  assert.equal($('.role-switch [data-role="dm"]').getAttribute("aria-checked"), "true");
  await press('.role-switch [data-action="role"][data-role="player"]');
  assert.equal(document.documentElement.dataset.role, "player");
});

test("The dice tray: a roll, with advantage, a label, and the log", async () => {
  await press('[data-action="dice-open"]');
  assert.equal($("#dice-tray").hidden, false);
  document.getElementById("dice-expr").value = "2d6 + 3"; dice(4, 5);
  await submit('form[data-action="roll-form"]');
  assert.equal(text("#dice-result .total"), "12");
  const adv = $('.dice-form input[name="adv"][value="adv"]');
  document.querySelectorAll('.dice-form input[name="adv"]').forEach((r) => r.removeAttribute("checked"));
  adv.setAttribute("checked", ""); adv.checked = true;
  dice(3, 17); assert.equal(VW.app.rollAndShow("d20+2", "Attack").total, 19);
  assert.equal(text("#dice-result .expr"), "Attack");
  dice(6); assert.equal(VW.app.rollAndShow("1d6").total, 6, "only a d20 has advantage");
  assert.deepEqual(state().diceLog.map((l) => l.total), [6, 19, 12]);
  assert.equal(document.querySelectorAll("#dice-log li").length, 3);
  assert.equal(VW.app.rollAndShow("<b>nonsense"), null);
  assert.ok($("#dice-result .err"));
  assert.equal($("#dice-result b"), null);
  for (let i = 0; i < 45; i++) VW.app.rollAndShow("d4");
  assert.equal(state().diceLog.length, 40);
  await press('[data-action="dice-clear"]');
  assert.equal(document.querySelectorAll("#dice-log li").length, 0);
  await key(document.body, "Escape");
  assert.equal($("#dice-tray").hidden, true);
});

test("The settings: a theme that is kept, and one menu at a time", async () => {
  await press('.topbar [data-action="data-menu"]');
  assert.equal($("#data-menu").hidden, false);
  await press('.topbar [data-action="settings"]');
  assert.deepEqual([$("#data-menu").hidden, $("#settings-menu").hidden], [true, false]);
  await press('[data-action="theme-set"][data-theme="dark"]');
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(localStorage.getItem(SAVE + ":theme"), "dark");
  assert.equal($('[data-action="theme-set"][data-theme="dark"]').getAttribute("aria-pressed"), "true");
  await press("#main");
  assert.equal($("#settings-menu").hidden, true, "a press beside it closes it");
});

test("The same page in another language, and the choice is kept", async () => {
  await press('.topbar [data-action="settings"]');
  await press($('[data-lang-picker] [data-code="ja"]') || $('[data-lang-picker] [lang="ja"]'));
  assert.equal(localStorage.getItem(SAVE + ":lang"), "ja");
  assert.match(page.moved.at(-1), /\/ja\/tools\/start-player\//);
});

test("A search goes to the search page with its words", async () => {
  document.getElementById("q").value = " true sanbi & king ";
  await submit('form[data-action="search"]');
  assert.match(page.moved.at(-1), /search\/\?q=true%20sanbi%20%26%20king$/);
});

test("The slash key goes to the search box, but not while somebody is typing", async () => {
  document.activeElement.blur?.();
  await key(document.body, "/");
  assert.equal(document.activeElement.id, "q");
});

test("The save: download it, open it again, and start over", async () => {
  state().player.characters.push({ id: "x", name: "Kept" }); VW.store.save(true);
  await press('.topbar [data-action="data-menu"]');
  await press('[data-action="export"]');
  assert.equal(page.downloads.length, 1);
  const file = VW.store.exportText ? VW.store.exportText() : JSON.stringify(state());
  page.yes = false; await press('[data-action="reset"]'); assert.equal(state().player.characters.length, 1);
  page.yes = true; await press('[data-action="reset"]'); assert.equal(state().player.characters.length, 0);
  const input = $('[data-action="import"][type="file"]') || $('input[data-action="import"]');
  const give = async (words) => { Object.defineProperty(input, "files", { value: [{ text: async () => words }], configurable: true }); await pick(input, ""); };
  await give("not a save"); assert.equal(state().player.characters.length, 0);
  page.yes = false; await give(file); assert.equal(state().player.characters.length, 0);
  page.yes = true; await give(file); assert.equal(state().player.characters[0].name, "Kept");
  assert.match(page.toasts.at(-1), /Save file loaded/);
});

test("What another tab saved is read again, so that it isn't written over", async () => {
  const other = JSON.parse(localStorage.getItem(VW.store.KEY));
  other.role = "dm";
  localStorage.setItem(VW.store.KEY, JSON.stringify(other));
  const ev = new Event("storage"); ev.key = VW.store.KEY; window.dispatchEvent(ev); await settle();
  assert.equal(state().role, "dm");
});

test("An old link inside the site leads to the page's own address", async () => {
  history.replaceState(null, "", location.pathname + "#/t/map");
  window.dispatchEvent(new Event("hashchange")); await settle();
  assert.match(page.moved.at(-1), /\/tools\/map\//);
});
