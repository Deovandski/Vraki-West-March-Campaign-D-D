/* The search (src/scripts/search.js) over the site's real pages. */
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, settle } from "./fake-page.js";

await openPage("search/", { entry: "search" });
const find = async (q) => { await VW.search(q); await settle(); return [...document.querySelectorAll(".results li")]; };
const says = () => document.querySelector(".search-page").textContent;

test("Nothing typed yet, and nothing found", async () => {
  assert.equal((await find("")).length, 0);
  assert.match(says(), /Type a word/);
  assert.equal((await find("xyzzy <b>")).length, 0);
  assert.match(says(), /Nothing matches “xyzzy <b>”/);
});

test("Every word has to be there, in any order and case, and is marked", async () => {
  const hits = await find("SANBI kingdom");
  assert.ok(hits.length > 1);
  for (const words of ["sanbi", "kingdom"]) assert.ok(hits.some((h) => [...h.querySelectorAll("mark")].some((m) => m.textContent.toLowerCase() === words)), words);
  assert.equal(hits.length, (await find("kingdom sanbi")).length);
});

test("A heading with the word comes first", async () => {
  assert.match((await find("bagarisa"))[0].querySelector(".r-head, .r-doc").textContent + (await find("bagarisa"))[0].textContent, /bagarisa/i);
  assert.match((await find("revival"))[0].querySelector(".r-head").textContent, /revival/i);
});

test("A player isn't shown the DM's pages, only how many there are", async () => {
  VW.store.state.role = "player";
  const few = (await find("ambush")).length, note = says();
  VW.store.state.role = "dm";
  const all = (await find("ambush")).length;
  assert.ok(all > few);
  assert.match(note, new RegExp(String(all - few)));
});

test("A result leads to its heading", async () => {
  const { ROOT } = await import("./fake-page.js"), fs = await import("node:fs"), { BASE } = await import("../src/lib/pages.js");
  for (const h of (await find("winga")).slice(0, 12)) {
    const [file, id] = h.querySelector("a").getAttribute("href").slice(BASE.length).split("#");
    const html = fs.readFileSync(`${ROOT}/dist/${decodeURIComponent(file)}index.html`, "utf8");
    if (id) assert.ok(html.includes(`id="${decodeURIComponent(id)}"`), h.querySelector("a").href);
  }
});

test("Only the last of two searches shows", async () => {
  const first = VW.search("sanbi"), second = VW.search("gandew");
  await Promise.all([first, second]);
  assert.match(says(), /“gandew”/);
  assert.equal(document.getElementById("q").value, "gandew");
});
