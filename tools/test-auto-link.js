/* AutoLink (src/scripts/auto-link.js): every mention becomes a link, and only to a web address. On a small page written here. */
import test from "node:test";
import assert from "node:assert/strict";
import { openHtml, settle } from "./fake-page.js";

await openHtml(`<!doctype html><html lang="en"><head><title>A page</title></head><body>
  <p id="whole" data-auto-link="#Tag" data-auto-link-href="https://www.example.org/ja/">About #Tag, and <a href="/x">#Tag in a link</a>.</p>
  <p id="here" data-auto-link="#Tag" data-auto-link-href="/lore/">About #Tag.</p>
  <p id="script" data-auto-link="#Tag" data-auto-link-href="javascript:alert(1)">About #Tag.</p>
  <p id="none" data-auto-link="#Tag">About #Tag.</p></body></html>`);
await import("../src/scripts/auto-link.js");
await settle();
const links = (id) => [...document.querySelectorAll(`#${id} a`)].map((a) => a.getAttribute("href"));

test("A mention links to the address it was given, and one that is a link already stays", () => {
  assert.deepEqual(links("whole"), ["https://www.example.org/ja/", "/x"]);
  assert.equal(links("here").length, 1);
  assert.ok(links("here")[0].endsWith("/lore/"));
});

test("Without an address, or with a script for one, the words stay words", () => {
  assert.deepEqual(links("script"), []);
  assert.deepEqual(links("none"), []);
  assert.equal(document.getElementById("script").textContent, "About #Tag.");
});
