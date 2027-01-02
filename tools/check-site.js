/* Checks the site before it's deployed (the Check workflow runs it on every pull request):

     node tools/check-site.js          the sources
     node tools/check-site.js dist     the built site as well

   The sources: it fails when
     - a script in tools/, sw.js or the handout renderer has a syntax error, or one of the site's scripts uses a name that
       nothing defines (the build doesn't notice, the page does);
     - a page listed in src/lib/pages.js isn't in the repo, or two pages have the same address;
     - a page links to a file or folder that isn't in the repo.
   The built site: it fails when a page
     - links to a page, a file or a heading that isn't there, or loads a script, a style or a picture that isn't there
       (what the deploy copies into data/ aside, because it may be missing);
     - still has a link to one of the site's old addresses ("#/t/map");
   and when the Google Search Console file isn't in it.
   Each of these is one test (CHECKS below), and "npm run test:report" counts them for the badge in README.md. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { docs, folders, tools, BASE } from "../src/lib/pages.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const CHECKS = {   // a test's name -> what it found wrong
  syntax: "The scripts have no syntax errors",
  names: "The site's scripts only use names that something defines",
  listed: "Every page in src/lib/pages.js is in the repo",
  addresses: "No two pages have the same address",
  repoLinks: "Every link of a page leads to a file in the repo"
};
const BUILT = {
  styles: "Built: no style has its braces in quotes",
  old: "Built: no link goes to one of the site's old addresses",
  links: "Built: every link, script, style and picture is there",
  google: "Built: the Google Search Console file is there"
};
const problems = Object.fromEntries(Object.keys({ ...CHECKS, ...BUILT }).map((k) => [k, []]));
const files = new Set(execFileSync("git", ["ls-files", "-z", "-c", "-o", "--exclude-standard"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 }).split("\0").filter((f) => f && fs.existsSync(path.join(ROOT, f))));
const dirs = new Set();
files.forEach((f) => { for (let d = path.posix.dirname(f); d !== "."; d = path.posix.dirname(d)) dirs.add(d); });

/* ---------------- the scripts ---------------- */
const scripts = [...files].filter((f) => /^(tools\/[^/]+|sw|Handouts\/source\/[^/]+)\.m?js$/.test(f));
scripts.forEach((f) => {
  try { execFileSync(process.execPath, ["--check", path.join(ROOT, f)], { stdio: "pipe" }); }
  catch (e) { problems.syntax.push(`${f}: ${String(e.stderr).split("\n").filter(Boolean).slice(0, 4).join(" ")}`); }
});
const own = [...files].filter((f) => /^src\/(scripts|lib)\/.*\.js$/.test(f));
const tsc = path.join(ROOT, "node_modules/typescript/bin/tsc");
if (fs.existsSync(tsc)) {
  let said = "";
  try {
    execFileSync(process.execPath, [tsc, "--ignoreConfig", "--noEmit", "--allowJs", "--checkJs", "--strict", "false", "--target", "esnext", "--module", "esnext",
      "--moduleResolution", "bundler", "--lib", "esnext,dom,dom.iterable", "--types", "node", "--skipLibCheck", ...own], { cwd: ROOT, encoding: "utf8", stdio: "pipe", maxBuffer: 1 << 26 });
  } catch (e) { said = String(e.stdout); }
  // Only the names and the imports: these scripts have no types, so the rest of what it says means nothing.
  said.split("\n").filter((l) => /error TS(2304|2305|2307|2451|2552|2614|18004):/.test(l)).forEach((l) => problems.names.push(l));
}

/* ---------------- the pages ---------------- */
const pages = Object.keys(docs), slugs = new Map();
pages.concat(Object.values(folders)).forEach((p) => { if (!files.has(p)) problems.listed.push(`src/lib/pages.js lists ${p}, which isn't in the repo.`); });
[...pages.map((p) => docs[p].slug), ...Object.keys(tools).map((id) => "tools/" + id), "", "search", "debug", "404"].forEach((s) => {
  if (slugs.has(s)) problems.addresses.push(`src/lib/pages.js gives two pages the address "${s}".`);
  slugs.set(s, true);
});
pages.filter((p) => files.has(p)).forEach((p) => {
  const text = read(p).replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  for (const m of text.matchAll(/\]\(\s*(?:<([^>\n]+)>|([^)\s]+))/g)) {
    const href = m[1] || m[2];
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) continue;
    const target = path.posix.join(path.posix.dirname(p), decodeURIComponent(href.split("#")[0])).replace(/\/$/, "");
    if (target !== "." && !files.has(target) && !dirs.has(target)) problems.repoLinks.push(`${p} links to ${href}, which isn't in the repo.`);
  }
});

/* ---------------- the built site ---------------- */
let built = 0;
if (process.argv[2]) {
  const OUT = path.resolve(process.argv[2]);
  const html = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!["Handouts", "data", "_astro"].includes(e.name)) walk(p); } else if (e.name.endsWith(".html") && !e.name.startsWith("google")) html.push(p);
    }
  })(OUT);
  const text = (s) => s.replace(/&#39;/g, "'").replace(/&quot;|&#34;/g, '"').replace(/&#38;|&amp;/g, "&");
  const ids = new Map();   // a page's file -> the ids in it
  const idsOf = (f) => {
    if (!ids.has(f)) ids.set(f, new Set([...fs.readFileSync(f, "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => text(m[1]))));
    return ids.get(f);
  };
  html.forEach((f) => {
    const name = path.relative(OUT, f).split(path.sep).join("/"), here = new URL("http://site" + BASE + name);
    const say = (what, kind = "links") => problems[kind].push(`${name} ${what}`);
    // Astro writes the inside of a <style is:inline> as it is, braces and quotes too, and the browser then drops the rule.
    if (/<style\b[^>]*>[^<]*\{'[{}]'\}/.test(fs.readFileSync(f, "utf8"))) say(`has a style written as {'{'}: write plain braces inside <style is:inline>.`, "styles");
    const seen = new Set();
    for (const m of fs.readFileSync(f, "utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script\b[^>]*>/gi, (s) => s.slice(0, s.indexOf(">") + 1)).matchAll(/\s(?:href|src|data-src|data-hires|data-full)="([^"]*)"/g)) {
      const to = text(m[1]);
      if (seen.has(to)) continue;
      seen.add(to);
      if (to.startsWith("#/")) { say(`still has the old address ${to}.`, "old"); continue; }
      let url;
      try { url = new URL(to, here); } catch (e) { say(`has an address that can't be read: ${to}`); continue; }
      if (url.origin !== here.origin || url.protocol === "mailto:") continue;
      if (!url.pathname.startsWith(BASE)) { say(`links to ${to}, outside the site.`); continue; }
      const rel = decodeURIComponent(url.pathname.slice(BASE.length));
      if (rel.startsWith("data/")) continue;
      const file = path.join(OUT, rel, /(^|\/)$/.test(rel) ? "index.html" : "");
      if (rel === "stats.json" || (fs.existsSync(file) && fs.statSync(file).isFile())) {
        const id = decodeURIComponent(url.hash.slice(1));
        if (id && file.endsWith(".html") && !idsOf(file).has(id)) say(`links to the heading ${to}, which isn't there.`);
      } else say(`links to ${to}, which isn't there.`);
    }
  });
  // Without this file the site stops being verified in Google Search Console (#28).
  if (!fs.existsSync(path.join(OUT, "google0c08003a2b869d98.html"))) problems.google.push("google0c08003a2b869d98.html isn't in the built site.");
  built = html.length;
}

for (const [kind, name] of Object.entries(process.argv[2] ? { ...CHECKS, ...BUILT } : CHECKS)) {
  const skip = kind === "names" && !fs.existsSync(tsc) && "TypeScript isn't installed (npm ci)";
  test(name, { skip }, () => assert.ok(!problems[kind].length, problems[kind].join("\n")));
}
console.log(`${scripts.length + own.length} scripts, ${pages.length} pages and their links${built ? `, and ${built} built pages` : ""} read.`);
