/* The Time Keeper on this site's pages (src/scripts/watch.js), with a small watch of four half timehunks in place of the
   lore site's. */
import test from "node:test";
import assert from "node:assert/strict";
import { openHtml, settle } from "./fake-page.js";

const NAMES = ["Sunnulow", "Suncore", "Monnalow", "Moncore"];
await openHtml(`<!doctype html><html lang="en"><head></head><body><main>
  <div data-watch-slot></div><ul data-watch-names><li>Suncore comes after Sunnulow. <a href="#x">Moncore</a></li></ul>
  <button data-watch-from="360" hidden><span data-watch-span></span></button><button data-watch-from="0" hidden></button></main></body></html>`, undefined, {
  serve: {
    "data/time-keeper.js": "window.TimeKeeper = { closed: 0, close() { this.closed++; }, load: async (tag, url) => { tag.innerHTML = await (await fetch(url)).text(); } };",
    "data/time-keeper.css": "",
    "data/time-keeper.html": `<div data-time-keeper-root data-start="360">${NAMES.map((n) => `<button data-tk-pick data-tk-en="${n}"><b class="time-keeper__name">${n}</b></button>`).join("")}</div>`
  }
});
await import("../src/scripts/watch.js");
const main = document.querySelector("main"), slot = document.querySelector("[data-watch-slot]");

test("The watch is put where the page wants it", async () => {
  await VW.watch.place(main); await settle();
  assert.ok(slot.querySelector("[data-time-keeper-root]"));
});

test("The names in a list open the watch on them, but not inside a link", () => {
  const made = [...document.querySelectorAll(".watch-name")];
  assert.deepEqual(made.map((b) => [b.textContent, b.getAttribute("data-time-keeper")]), [["Suncore", "Suncore"], ["Sunnulow", "Sunnulow"]]);
  assert.equal(document.querySelector("li").textContent, "Suncore comes after Sunnulow. Moncore");
});

test("A shift's button knows its half timehunk, also past midnight", () => {
  const [morning, night] = document.querySelectorAll("[data-watch-from]");
  assert.deepEqual([morning.getAttribute("data-time-keeper"), morning.hidden, morning.textContent], ["Sunnulow", false, "Sunnulow to Sunnulow"]);
  assert.equal(night.getAttribute("data-time-keeper"), "Moncore");
});

test("Drawn again, the page isn't done twice; without a place for it, the watch closes", async () => {
  await VW.watch.place(main);
  assert.equal(document.querySelectorAll(".watch-name").length, 2);
  await VW.watch.place(document.createElement("div"));
  assert.equal(TimeKeeper.closed, 1);
});
