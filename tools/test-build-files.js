/* What the build writes besides the pages: the files for AI tools and search engines (tools/llms.js), the repository's own
   files (src/integrations/repo-files.js), the page budget (tools/perf-budget.ts) and Deo on the missing page. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PassThrough } from "node:stream";
import { pathToFileURL } from "node:url";
import { runTool, folder } from "./run-tool.js";
import { docs, tools, docUrl, toolUrl, BASE, LANGS } from "../src/lib/pages.js";
import repoFiles from "../src/integrations/repo-files.js";
import { shrugDeo } from "../src/lib/shrug-deo.js";

test("For AI tools: every page once, links made whole, and the DM's pages last", () => {
  const disk = folder(), { code } = runTool("llms.js", [path.join(disk.at, "out")], disk);
  assert.equal(code, 0);
  const index = disk.read("out/llms.txt"), full = disk.read("out/llms-full.txt");
  const sources = [...full.matchAll(/^Source: (https\S+\.md)$/gm)].map((m) => decodeURIComponent(m[1]).replace(/^https:\/\/[^/]+\//, ""));
  assert.deepEqual([...sources].sort(), Object.keys(docs).sort());
  const roles = sources.map((p) => docs[p].role === "dm");
  assert.equal(roles.lastIndexOf(false) + 1, roles.indexOf(true), "a DM page comes before a player's");
  for (const [, to] of full.matchAll(/\]\(([^)\s]+)\)/g)) assert.match(to, /^(https?:|mailto:)/, to);
  assert.equal(index.match(/^- \[.*\.md\)/gm).length, sources.length);
});

test("For search engines: the players' pages in every language, and none of the DM's", () => {
  const disk = folder();
  runTool("llms.js", [path.join(disk.at, "out")], disk);
  const at = new Set([...disk.read("out/sitemap.xml").matchAll(/<loc>([^<]+)</g)].map((m) => new URL(m[1].replaceAll("&amp;", "&")).pathname));
  for (const d of Object.values(docs)) assert.equal(at.has(docUrl(d.path, "en")), d.role !== "dm", d.path);
  for (const id of Object.keys(tools)) assert.equal(at.has(toolUrl(id, "en")), tools[id].role !== "dm", id);
  assert.match(disk.read("out/robots.txt"), /Sitemap: https:\/\/.+\/sitemap\.xml/);
});

const { "astro:server:setup": setup, "astro:build:done": done } = repoFiles().hooks;

test("The repository's files: copied with the site, without what isn't for it", () => {
  const disk = folder({ "_astro/b.css": "", "_astro/a.js": "" });
  let said = "";
  done({ dir: pathToFileURL(disk.at + "/"), logger: { info: (t) => { said = t; } } });
  assert.match(said, /Copied/);
  for (const f of ["README.md", "sw.js", "google0c08003a2b869d98.html", ...Object.keys(docs)]) assert.ok(disk.has(f), f);
  for (const f of ["package.json", "CLAUDE.md.bak", "src", "tools", "Handouts/source/package.json", "Handouts/source/node_modules", ".github"]) assert.ok(!disk.has(f), f);
  const texts = disk.json("site/docs.json");
  assert.deepEqual(Object.keys(texts).sort(), Object.keys(docs).sort());
  assert.ok(!/\/badges\//.test(texts["README.md"]), "the badges stay off the website");
  const { assets, pages } = disk.json("site/offline.json");
  assert.deepEqual(assets, [BASE + "_astro/a.js", BASE + "_astro/b.css"]);
  assert.deepEqual(Object.keys(pages), ["en", ...LANGS]);
  assert.equal(new Set(pages.ja).size, Object.keys(docs).length + Object.keys(tools).length + 2);
});

test("While writing the site: the same files, and nothing else of the repository", async () => {
  let serve;
  setup({ server: { middlewares: { use: (f) => { serve = f; } } } });
  const get = (url) => new Promise((answer) => {
    const res = new PassThrough(), heads = {}, parts = [];
    res.setHeader = (k, v) => { heads[k] = v; };
    res.on("data", (d) => parts.push(d)).on("end", () => answer({ type: heads["Content-Type"], text: Buffer.concat(parts).toString() }));
    serve({ url }, res, () => answer(null));
  });
  const first = Object.keys(docs).find((p) => /&/.test(p));
  const page = await get(BASE + encodeURI(first) + "?x=1");
  assert.match(page.type, /^text\/markdown/);
  assert.equal(page.text, fs.readFileSync(path.join(import.meta.dirname, "..", first), "utf8"));
  assert.ok(JSON.parse((await get(BASE + "site/docs.json")).text)["README.md"]);
  for (const no of ["package.json", "..%2f..%2fetc/passwd", "World%20Lore/../package.json", "Maps", ".git/config", "nothing.md"]) assert.equal(await get(BASE + no), null, no);
});

test("The page budget: measures what a page loads, and says which one is over", () => {
  const html = (more) => `<head><link rel="stylesheet" href="${BASE}a.css"></head><body><img src="x.png">${more}</body>`;
  const disk = folder({
    "perf-budget.json": { default: { html: 1, css: 1, js: 1, eager: 1 }, pages: { "big/index.html": { eager: 2 } } },
    "dist/index.html": html(""), "dist/big/index.html": html('<img src="y.png"><img src="z.png"><img loading="lazy" src="l.png">'), "dist/a.css": "p{}"
  });
  const { code, out } = runTool("perf-budget.ts", [], disk);
  assert.equal(code, 1);
  assert.match(out, /^ok +\/ /m);
  assert.match(out, /^OVER +\/big\/ .*eager +3 +over: eager$/m);
  const md = runTool("perf-budget.ts", ["--markdown"], disk).out;
  assert.match(md, /Performance budget: 1 page over/);
  assert.match(md, /⚠️ `\/big\/`.*\*\*3\*\* \(budget 2\)/);
  disk.add({ "dist/big/index.html": html("") });
  assert.equal(runTool("perf-budget.ts", [], disk).code, 0);
});

test("Deo on the missing page: two poses, in the colours asked for, and words only when there are some", () => {
  const plain = shrugDeo(), named = shrugDeo('Deo "shrugs" <here>');
  assert.match(plain, /aria-hidden="true"/);
  assert.match(named, /role="img" aria-label="Deo &quot;shrugs&quot; &lt;here&gt;"/);
  assert.match(plain, /shrug-deo__down"><path .*shrug-deo__up"><path /);
  const fills = new Set([...plain.matchAll(/fill="([^"]+)"/g)].map((m) => m[1]));
  assert.ok(fills.size > 3);
});
