/* Checks the site before it's deployed (the Check workflow runs it on every pull request). No dependencies:

     node tools/check-site.js

   It fails when:
     - a script in site/js/, tools/, site/ or sw.js has a syntax error;
     - a page listed in site/js/content.js isn't in the repo, or is listed only by a different spelling;
     - a page links to a file or folder that isn't in the repo;
     - index.html loads a stylesheet or script that isn't in the repo (what the build writes aside);
     - content.js would load a page that isn't on its list (an address can name any file, even another site's). */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const problems = [];
const files = new Set(execFileSync("git", ["ls-files", "-z", "-c", "-o", "--exclude-standard"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 }).split("\0").filter(Boolean));
const folders = new Set();
files.forEach((f) => { for (let d = path.posix.dirname(f); d !== "."; d = path.posix.dirname(d)) folders.add(d); });

const scripts = [...files].filter((f) => /^(site\/js\/[^/]+|site\/[^/]+|tools\/[^/]+|sw)\.js$/.test(f) && f !== "site/snapshot.js");
scripts.forEach((f) => {
  try { execFileSync(process.execPath, ["--check", path.join(ROOT, f)], { stdio: "pipe" }); }
  catch (e) { problems.push(`${f}: ${String(e.stderr).split("\n").filter(Boolean).slice(0, 4).join(" ")}`); }
});

// content.js in a page that fetches nothing.
let fetched = 0;
global.window = { VW: { util: { encPath: encodeURI }, i18n: { lang: "en" } } };
global.location = { protocol: "https:" };
global.fetch = async () => { fetched++; return { ok: true, text: async () => "" }; };
require("../site/js/content.js");
const C = window.VW.content;
const pages = Object.keys(C.docs);
pages.concat(Object.values(C.folders)).forEach((p) => { if (!files.has(p)) problems.push(`site/js/content.js lists ${p}, which isn't in the repo.`); });

pages.filter((p) => files.has(p)).forEach((p) => {
  const text = read(p).replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  for (const m of text.matchAll(/\]\(\s*(?:<([^>\n]+)>|([^)\s]+))/g)) {
    const href = m[1] || m[2];
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) continue;
    const target = path.posix.join(path.posix.dirname(p), decodeURIComponent(href.split("#")[0])).replace(/\/$/, "");
    if (target !== "." && !files.has(target) && !folders.has(target)) problems.push(`${p} links to ${href}, which isn't in the repo.`);
  }
});

for (const m of read("index.html").matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/g)) {
  if (/^(?:https?:|#)|['+]|^site\/i18n\/|^(?:llms(?:-full)?\.txt|sitemap\.xml)$/.test(m[1])) continue;
  if (!files.has(m[1].split("?")[0])) problems.push(`index.html loads ${m[1]}, which isn't in the repo.`);
}

(async () => {
  for (const p of ["//example.com/x.md", "https://example.com/x.md", "D&D Campaign/../x.md", "constructor"]) {
    let loaded = true;
    try { await C.getDoc(p); } catch (e) { loaded = false; }
    if (loaded || fetched) problems.push(`content.js would load "${p}", which isn't one of the site's pages.`);
  }
  if (problems.length) { console.error(problems.join("\n") + `\n${problems.length} problem${problems.length === 1 ? "" : "s"}.`); process.exit(1); }
  console.log(`${scripts.length} scripts, ${pages.length} pages and their links: all fine.`);
})();
