/* A Markdown page of the repo as the website shows it: the HTML, its contents list, and a line about it for search engines.
   Used by the build (src/components/DocPage.astro). What it does to the page:
     - every heading gets an id from its English words, so a link to a section works in every language
     - links between the Markdown files become links between the site's pages
     - the picture of the travel map becomes the one that zooms (src/scripts/map-viewer.js)
     - "2d6+3" in the text becomes a button that rolls it (src/scripts/app.js) */
import { readFileSync } from "node:fs";
import { marked } from "marked";
import { parseHTML } from "linkedom";
import { docs, folders, has, keptEnglish, docUrl, toolUrl, fileUrl } from "./pages.js";
import { slug } from "./parse.js";
import { mapFigure } from "./travel-map.js";
import { words } from "./words.js";

export const REPO = "https://github.com/Deovandski/Vraki-West-March-Campaign-D-D";
const onGitHub = (path) => REPO + (/\.[^/]+$/.test(path) ? "/blob/main/" : "/tree/main/") + path.split("/").map(encodeURIComponent).join("/");
// Files of the repo that are on the website at the same address (src/integrations/repo-files.js).
const onSite = (path) => /^(Maps|Handouts)\/.*\.(pdf|jpe?g|png|webp|ttf)$|^sw\.js$/i.test(path);
const HEADS = "h1,h2,h3,h4";

const read = (path) => readFileSync(path, "utf8").replace(/\r\n?/g, "\n");
// Chinese and Japanese write no space before "*（…）*", and Markdown then doesn't take the stars for italics (or bold).
const cjkStars = (md) => md.replace(/(?<=[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af])(\*{1,2})([（「『][^*\n]*[）」』])\1/g,
  (_all, stars, text) => (stars.length === 2 ? `<strong>${text}</strong>` : `<em>${text}</em>`))
  .replace(/(?<=[^*\s]\*\*)\*([（「『][^*\n]*[）」』])\*(?!\*)/g, "<em>$1</em>");   // right after something bold
const toDom = (md) => parseHTML('<!doctype html><html><body><div id="doc">' + marked.parse(cjkStars(md), { gfm: true }) + "</div></body></html>").document;

function resolve(base, rel) {
  const stack = base.split("/").slice(0, -1);
  rel.split("/").forEach((seg) => {
    if (!seg || seg === ".") return;
    if (seg === "..") stack.pop(); else stack.push(seg);
  });
  return stack.join("/");
}
const decoded = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };

const english = {};   // path -> its headings' ids, in page order
function headingIds(path, en) {
  if (english[path]) return english[path];
  const seen = {};
  return (english[path] = [...toDom(en).querySelectorAll(HEADS)].map((h) => {
    let id = slug(h.textContent) || "section";
    if (seen[id]) id += "-" + seen[id]++; else seen[id] = 1;
    return id;
  }));
}

/* ---------------- one page ---------------- */
// -> { html, toc: [{ level, id, text }], description, english: true when nothing of it is translated, kept: true for the license }
export function renderDoc(path, lang) {
  const I = words(lang), { __ } = I;
  const en = read(path), kept = lang !== "en" && keptEnglish(path);
  const md = kept ? en : I.translateMd(en);
  const document = toDom(md), root = document.getElementById("doc");

  const ids = headingIds(path, en);
  root.querySelectorAll(HEADS).forEach((h, k) => { h.id = ids[k] || slug(h.textContent) || "section"; });
  root.querySelectorAll("a[href]").forEach((a) => fixLink(a, path, lang));
  root.querySelectorAll("img[src]").forEach((img) => fixPicture(img, path, __));
  if (/World Lore\/02 - Time, Calendar & Units\.md$/.test(path)) addWatch(document, root);
  root.querySelectorAll("table").forEach((t) => {
    const w = document.createElement("div");
    w.className = "table-wrap";
    t.replaceWith(w);
    w.appendChild(t);
  });
  linkDice(document, root, __);

  const toc = [...root.querySelectorAll("h2,h3")].map((h) => ({ level: h.tagName.toLowerCase(), id: h.id, text: h.textContent }));
  return { html: root.innerHTML, toc, description: describe(root) || __(docs[path].title), english: lang !== "en" && md === en, kept };
}

function newTab(a) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); }

function fixLink(a, path, lang) {
  const href = a.getAttribute("href");
  if (/^(https?:|mailto:)/i.test(href)) { newTab(a); return; }
  if (href.startsWith("#")) return;
  const [file, frag] = href.split("#");
  const full = resolve(path, decoded(file)).replace(/\/$/, "");
  if (has(full)) a.setAttribute("href", docUrl(full, lang, frag && decoded(frag)));
  else if (folders[full]) a.setAttribute("href", docUrl(folders[full], lang));
  else if (full === "Handouts" || full === "Handouts/images") a.setAttribute("href", toolUrl("handouts", lang));
  else if (onSite(full)) { a.setAttribute("href", fileUrl(full)); if (/\.(pdf|jpg|png)$/i.test(full)) a.setAttribute("target", "_blank"); }
  else { a.setAttribute("href", onGitHub(full) + (frag ? "#" + frag : "")); newTab(a); }   // the code and the like: on GitHub
}

function fixPicture(img, path, __) {
  const src = img.getAttribute("src");
  if (!/^https?:/i.test(src)) {
    const full = resolve(path, decoded(src));
    if (/Maps\/web\/west-march-map/.test(full)) { (img.closest("a") || img).outerHTML = mapFigure(__, img.getAttribute("alt")); return; }
    img.setAttribute("src", fileUrl(full));
  }
  img.setAttribute("loading", "lazy");
}

// The Time Keeper (#58) sits in "Time of day", after its first paragraph, and the list of half timehunks under it opens it
// on the one you press (src/scripts/watch.js wraps the names once the watch is in).
function addWatch(document, root) {
  const h = root.querySelector('h2[id^="time-of-day"]'), p = h && h.nextElementSibling;
  if (!p) return;
  const slot = document.createElement("div");
  slot.className = "watch-slot";
  slot.setAttribute("data-watch-slot", "");
  p.after(slot);
  const list = slot.nextElementSibling;
  if (list && list.tagName === "UL") list.setAttribute("data-watch-names", "");
}

// Turns "2d6+3", "d20", "1d4+2" in text into roll buttons.
const DICE = /\b(\d*d(?:4|6|8|10|12|20|100)(?:\s?[+−-]\s?\d+)?)\b/g;
const NOT_IN = new Set(["A", "CODE", "BUTTON", "H1", "H2", "FIGURE"]);
function linkDice(document, root, __) {
  const nodes = [];
  (function walk(el) {
    el.childNodes.forEach((n) => {
      if (n.nodeType === 3) { if (n.nodeValue.search(DICE) >= 0) nodes.push(n); }
      else if (n.nodeType === 1 && !NOT_IN.has(n.tagName)) walk(n);
    });
  })(root);
  nodes.forEach((n) => {
    const parts = n.nodeValue.split(DICE).map((text, k) => {
      if (k % 2 === 0) return document.createTextNode(text);
      const b = document.createElement("button");
      b.setAttribute("type", "button");
      b.className = "dice-link";
      b.setAttribute("data-action", "roll");
      b.setAttribute("data-expr", text.replace(/−/g, "-").replace(/\s/g, ""));
      b.setAttribute("title", __("Roll {dice}", { dice: text }));
      b.textContent = text;
      return b;
    });
    n.replaceWith(...parts);
  });
}

// The page's first real sentence, for search engines and link previews.
function describe(root) {
  const p = [...root.querySelectorAll("p")].map((x) => x.textContent.replace(/\s+/g, " ").trim()).find((t) => t.length >= 40);
  if (!p || p.length <= 200) return p || "";
  const cut = p.slice(0, 197);
  return (/\s/.test(cut) ? cut.replace(/\s+\S*$/, "") : cut) + "…";
}
