/* The repo's own files on the website: the Markdown pages as they are (for AI tools and the "llms" files), the maps, the
   handouts, what the deploy copied from the lore site and Vraki Atlas (data/), the words of the translations
   (site/i18n/, written by tools/i18n.js build) and the offline worker. They stay where they are in the repo and keep
   their addresses: `astro dev` serves them from there, and `astro build` copies them into dist/.
   It also writes two files the site's scripts read:
     site/docs.json     every rules and lore page's Markdown, { "<path>": "…" }: the search and the tools read the rules from it
     site/offline.json  what the offline worker saves (sw.js): { assets: [the styles and scripts], pages: { en: […], ja: […] } } */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { docs, tools, pageUrl, docUrl, toolUrl, BASE, LANGS } from "../lib/pages.js";

const ROOT = process.cwd();
const FOLDERS = ["World Lore", "D&D Campaign", "Maps", "Handouts", "data", "site"];
// google0c08003a2b869d98.html is the Google Search Console check (#28): never remove it from this list or the repo.
const FILES = ["sw.js", "google0c08003a2b869d98.html"];
// The handout renderer and its Playwright install aren't part of the site.
const SKIP = /(^|\/)(\.[^/]*|node_modules|package(-lock)?\.json)(\/|$)/;
const isRepoFile = (p) => !SKIP.test(p) && (FOLDERS.includes(p.split("/")[0]) || FILES.includes(p) || /^[^/]+\.md$/.test(p));

const docsJson = () => JSON.stringify(Object.fromEntries(Object.keys(docs).map((p) => [p, fs.readFileSync(path.join(ROOT, p), "utf8").replace(/\r\n?/g, "\n")])));

function offlineJson(out) {
  const assets = fs.readdirSync(path.join(out, "_astro")).sort().map((f) => BASE + "_astro/" + f);
  const pages = Object.fromEntries(["en", ...LANGS].map((l) => [l, [
    pageUrl("", l), ...Object.keys(docs).map((p) => docUrl(p, l)), ...Object.keys(tools).map((id) => toolUrl(id, l)), pageUrl("search", l)
  ]]));
  return JSON.stringify({ assets, pages });
}

const TYPES = { ".md": "text/markdown; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css",
  ".html": "text/html; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf", ".ttf": "font/ttf", ".svg": "image/svg+xml" };

export default function repoFiles() {
  return {
    name: "repo-files",
    hooks: {
      "astro:server:setup": ({ server }) => {
        server.middlewares.use((req, res, next) => {
          let p = decodeURIComponent(String(req.originalUrl || req.url).split(/[?#]/)[0]);
          if (!p.startsWith(BASE)) return next();
          p = path.posix.normalize(p.slice(BASE.length));
          if (p === "site/docs.json") { res.setHeader("Content-Type", TYPES[".json"]); return res.end(docsJson()); }
          const file = path.join(ROOT, p);
          if (p.startsWith("..") || !isRepoFile(p) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
          res.setHeader("Content-Type", TYPES[path.extname(p).toLowerCase()] || "application/octet-stream");
          fs.createReadStream(file).pipe(res);
        });
      },
      "astro:build:done": ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        const names = [...FOLDERS, ...FILES, ...fs.readdirSync(ROOT).filter((n) => /\.md$/.test(n))].filter((n) => fs.existsSync(path.join(ROOT, n)));
        names.forEach((n) => fs.cpSync(path.join(ROOT, n), path.join(out, n), {
          recursive: true, filter: (from) => isRepoFile(path.relative(ROOT, from).split(path.sep).join("/"))
        }));
        fs.writeFileSync(path.join(out, "site/docs.json"), docsJson());
        fs.writeFileSync(path.join(out, "site/offline.json"), offlineJson(out));
        logger.info("Copied the repo's files: " + names.length + " files and folders.");
      }
    }
  };
}
