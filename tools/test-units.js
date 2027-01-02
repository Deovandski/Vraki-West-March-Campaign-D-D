/* Feet and miles shown as meters and kilometers, in every language of the site (src/scripts/units.js). */
import test from "node:test";
import assert from "node:assert/strict";
import { openHtml, press, key, settle } from "./fake-page.js";
import { LANGS } from "../src/lib/pages.js";

const page = await openHtml(`<!doctype html><html lang="en"><head></head><body>
  <p id="a">Range 30 ft</p><p id="b"><code>30 ft</code> <span data-units-skip>30 ft</span></p>
  <div id="picker" data-storage-key="units"></div><div id="other" data-options="broken"></div></body></html>`);
await import("../src/scripts/units.js");
const say = (text, lang = "en") => Units.convert(text, { lang, locale: lang });

test("Distances in English", () => {
  const is = { "30 ft": "9 m", "10-ft cone": "3 m cone", "5–6 ft": "1.5–1.8 m", "range 80/320 feet": "range 80/96 m", "a mile away": "1.5 km away", "1,000 miles": "1,500 km",
    "2.5 miles": "3.8 km", "24 × 12 in": "61 × 30 cm", "3 inches": "7.6 cm", "for miles": "for kilometers" };
  for (const [from, to] of Object.entries(is)) assert.equal(say(from), to, from);
});

test("What isn't a distance stays", () => {
  for (const s of ["12 in the morning", "2d6 damage", "a 5 footlocker row", "", "1042 A.G."]) assert.equal(say(s), s);
  assert.equal(Units.convert(null), null);
});

test("Every language of the site has its words", () => {
  const thirty = { zh: ["30英尺", "9米"], ja: ["30フィート", "9メートル"], pt: ["30 pés", "9 m"], es: ["30 pies", "9 m"], ar: ["30 قدمًا", "9 م"], ko: ["30피트", "9미터"] };
  for (const lang of LANGS) assert.equal(say(thirty[lang][0], lang), thirty[lang][1], lang);
  assert.equal(say("30 ft", "nl"), "9 m", "a language it doesn't know is read as English");
  assert.equal(say("2,5 milhas", "pt-BR"), "3,8 km");
});

test("The page changes with the choice, what comes later too, and back again as it was written", async () => {
  const text = (id) => document.getElementById(id).textContent;
  Units.mount(document.getElementById("picker"));
  Units.watch(document.body, { lang: "en", units: "imperial" });
  assert.equal(text("a"), "Range 30 ft");
  await press('#picker [data-value="metric"]');
  assert.equal(text("a"), "Range 9 m");
  assert.equal(text("b"), "30 ft 30 ft");
  assert.equal(localStorage.getItem("units"), "metric");
  const p = document.createElement("p");
  p.textContent = "and 60 ft more";
  document.body.append(p);
  await settle();
  assert.equal(p.textContent, "and 18 m more");
  await press('#picker [data-value="imperial"]');
  assert.deepEqual([text("a"), p.textContent], ["Range 30 ft", "and 60 ft more"]);
});

test("The choice works with the keyboard, and a page can refuse it", async () => {
  const el = document.getElementById("picker"), first = el.querySelector("button");
  first.focus();
  await key(first, "ArrowDown");
  assert.equal(el.unitPicker.value, "metric");
  assert.equal(document.activeElement.dataset.value, "metric");
  await key(document.activeElement, "Home");
  assert.equal(el.unitPicker.value, "imperial");
  await key(document.activeElement, "a");
  assert.equal(el.unitPicker.value, "imperial");
  const no = (e) => e.preventDefault();
  el.addEventListener("unitpick", no);
  await key(document.activeElement, "End");
  assert.equal(el.unitPicker.value, "imperial");
  el.removeEventListener("unitpick", no);
});

test("The choice that was kept", () => {
  localStorage.setItem("units", "metric");
  assert.equal(Units.preferred("units"), "metric");
  localStorage.setItem("units", "cubits");
  assert.equal(Units.preferred("units", "metric"), "metric");
  assert.equal(Units.preferred(null), "imperial");
  Units.mount(document.getElementById("other"));
  assert.equal(page.document.querySelectorAll("#other button").length, 2);
});
