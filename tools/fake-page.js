/* For the tests (tools/test-*.js): opens a page of the built site in Node, without a browser, and runs the site's own
   scripts on it, from src/. What a visitor does is a press, a choice or a word typed.

     import { openPage, press, pick, type, key, submit, dice, settle } from "./fake-page.js";
     const page = await openPage("tools/travel/", { entry: "travel", store: { role: "dm" } });
     await press('[data-action="trip-new"]');

   openPage(address, options)
     address   the page's address after the site's own ("tools/travel/", "ja/tools/travel/?trip=1"), from dist/
     entry     the script in src/scripts/entries/ that the page loads, or null for none
     store     what the browser had saved before the visit: the save (an object), or `null`
     local     other things in the browser's storage, by their whole name
     serve     files the site doesn't have here ("data/castle-mood.js": "…"); everything else is read from dist/
   It gives { document, moved, toasts, asked, downloads }: where the page sent the visitor, what it said, what it asked
   and what it let them download.

   One page per test file: the scripts keep what they know for as long as the page is open, as in a browser. Node has no
   layout, so nothing here can say how something looks; npm run preview and a look at it do. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { registerHooks } from "node:module";
import { parseHTML } from "linkedom";
import { BASE, SITE } from "../src/lib/pages.js";

export const ROOT = path.resolve(import.meta.dirname, "..");
const DIST = path.join(ROOT, "dist");
const WAIT = 5;

/* Astro fills in import.meta.env when it builds. The same number of letters goes in, so that the coverage still points
   at the right places. */
globalThis.VITE_DEV = false;
let served = {};   // the files that only the deploy has, as the test wrote them: a page can import one too
registerHooks({
  resolve(specifier, context, next) {
    const code = specifier.startsWith(BASE) && served[specifier.slice(BASE.length)];
    return code ? { url: "data:text/javascript," + encodeURIComponent(code), format: "module", shortCircuit: true } : next(specifier, context);
  },
  load(url, context, next) {
    const out = next(url, context);
    if (!/\/src\/scripts\//.test(url) || !out.source) return out;
    return { ...out, source: String(out.source).replaceAll("import.meta.env.DEV", "globalThis.VITE_DEV") };
  }
});

const set = (name, value) => Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
/* Until what was started has finished: a few turns of the loop are enough, because every file is on the disk. */
export async function settle(ms = WAIT) { for (let i = 0; i < 4; i++) await wait(ms); }

function storage(start) {
  const kept = new Map(Object.entries(start));
  return {
    getItem: (k) => (kept.has(String(k)) ? kept.get(String(k)) : null),
    setItem: (k, v) => void kept.set(String(k), String(v)),
    removeItem: (k) => void kept.delete(String(k)),
    key: (i) => [...kept.keys()][i] ?? null,
    clear: () => kept.clear(),
    get length() { return kept.size; }
  };
}

/* The page's own events ("storage", "popstate"): Node's globalThis has none. */
function listeners() {
  const all = {};
  set("addEventListener", (type, fn) => void (all[type] ||= new Set()).add(fn));
  set("removeEventListener", (type, fn) => void all[type]?.delete(fn));
  set("dispatchEvent", (ev) => { [...(all[ev.type] || [])].forEach((fn) => fn(ev)); return true; });
}

export async function openPage(address, { entry = null, store, local = {}, serve = {} } = {}) {
  const url = new URL(address, SITE);
  const file = path.join(DIST, url.pathname.slice(BASE.length), "index.html");
  if (!fs.existsSync(file)) throw new Error(`${address} isn't in dist/. Run "npm run build" first.`);
  return openHtml(fs.readFileSync(file, "utf8"), url, { entry, store, local, serve });
}

/* The same for a page written in the test itself, which needs no build. */
export async function openHtml(html, url = new URL(SITE), { entry = null, store, local = {}, serve = {} } = {}) {
  const page = { moved: [], toasts: [], asked: [], downloads: [], yes: true, fetched: [] };
  served = serve;
  const window = parseHTML(html);
  const { document } = window;
  page.document = document;
  set("window", globalThis);
  set("self", globalThis);
  for (const name of ["document", "Event", "CustomEvent", "HTMLElement", "Element", "Node", "MutationObserver", "customElements", "DocumentFragment", "DOMParser", "Image"]) {
    if (window[name]) set(name, window[name]);
  }
  /* linkedom also tells an observer about attributes when it only asked for what comes and goes. */
  const Observer = window.MutationObserver;
  set("MutationObserver", class {
    #on = new Observer((all) => { const mine = all.filter((r) => r.type !== "attributes" || this.attributes); if (mine.length) this.tell(mine, this); });
    constructor(tell) { this.tell = tell; }
    observe(what, options) { this.attributes = options.attributes || options.attributeFilter; this.#on.observe(what, options); }
    disconnect() { this.#on.disconnect(); }
    takeRecords() { return this.#on.takeRecords(); }
  });
  listeners();

  const here = new URL(url);
  const go = (to) => page.moved.push(new URL(to, here).href);
  set("location", {
    get href() { return here.href; }, set href(to) { go(to); },
    get origin() { return here.origin; }, get pathname() { return here.pathname; }, get search() { return here.search; }, get hash() { return here.hash; },
    get host() { return here.host; }, get protocol() { return here.protocol; },
    replace: go, assign: go, reload: () => go(here.href), toString: () => here.href
  });
  const turn = (state, title, to) => { if (to != null) here.href = new URL(to, here).href; };
  set("history", { pushState: turn, replaceState: turn, state: null, back() {}, length: 1 });
  set("localStorage", storage({ ...(store ? { "vraki-west-march:v1": JSON.stringify({ app: "vraki-west-march", version: 1, ...store }) } : {}), ...local }));
  set("sessionStorage", storage({}));
  set("navigator", { language: "en-US", languages: ["en-US"], userAgent: "Node", onLine: true, platform: "", clipboard: { writeText: async (t) => void (page.copied = t) } });
  set("matchMedia", (query) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  set("print", () => void (page.printed = (page.printed || 0) + 1));
  set("confirm", (q) => { page.asked.push(q); return page.yes; });
  set("scrollTo", () => {});
  set("scrollX", 0); set("scrollY", 0); set("innerWidth", 1280); set("innerHeight", 800); set("devicePixelRatio", 1);
  set("requestAnimationFrame", (fn) => setTimeout(() => fn(performance.now()), 1));
  set("cancelAnimationFrame", clearTimeout);
  set("getComputedStyle", () => ({ getPropertyValue: () => "", direction: document.documentElement.getAttribute("dir") || "ltr" }));
  set("CSS", { escape: (s) => String(s).replace(/[^\w-]/g, "\\$&"), supports: () => false });
  for (const name of ["IntersectionObserver", "ResizeObserver"]) set(name, class { observe() {} unobserve() {} disconnect() {} });
  URL.createObjectURL = (blob) => { page.downloads.push(blob); return "blob:" + page.downloads.length; };
  URL.revokeObjectURL = () => {};

  /* The site's files. What only the deploy has (data/) is missing, unless the test serves it. */
  const read = (to) => {
    const name = decodeURIComponent(new URL(to, here).pathname.slice(BASE.length));
    page.fetched.push(name);
    if (name in serve) return typeof serve[name] === "string" ? serve[name] : JSON.stringify(serve[name]);
    const f = path.join(DIST, name);
    return f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f) : null;
  };
  set("fetch", async (to) => { const body = read(to); return body == null ? new Response("", { status: 404 }) : new Response(body); });

  fillIn(window, document);
  const run = (code, name) => vm.runInThisContext(code, { filename: name });
  const append = document.head.appendChild;
  document.head.appendChild = function (el) {
    const out = append.call(this, el);
    if (el.localName === "script" && el.src) {
      const code = read(el.src);
      setTimeout(() => { if (code == null) el.onerror?.(new window.Event("error")); else { run(String(code), el.src); el.onload?.(new window.Event("load")); } });
    }
    return out;
  };
  /* The scripts written in the page, in order; the modules are the entry's. */
  for (const s of document.querySelectorAll("script")) {
    if (s.getAttribute("type") && s.getAttribute("type") !== "text/javascript") continue;
    const src = s.getAttribute("src");
    const code = src ? read(src) : s.textContent;
    if (code != null) run(String(code), src || "page");
  }
  if (entry) {
    await import(`../src/scripts/entries/${entry}.js`);
    await settle();
    if (globalThis.VW) { const say = globalThis.VW.toast; globalThis.VW.toast = (msg, kind) => { page.toasts.push(msg); say(msg, kind); }; }
  }
  return page;
}

/* What linkedom leaves out and the scripts use. */
function fillIn(window, document) {
  const proto = window.HTMLElement.prototype;
  const add = (on, name, value) => { if (!(name in on)) Object.defineProperty(on, name, { value, writable: true, configurable: true }); };
  add(proto, "scrollIntoView", () => {});
  add(proto, "getBoundingClientRect", () => ({ x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }));
  for (const name of ["offsetWidth", "offsetHeight", "offsetTop", "offsetLeft", "clientWidth", "clientHeight", "scrollTop", "scrollHeight"]) add(proto, name, 0);
  add(proto, "showModal", function () { this.setAttribute("open", ""); });
  add(proto, "show", function () { this.setAttribute("open", ""); });
  add(proto, "close", function () { this.removeAttribute("open"); this.dispatchEvent(new window.Event("close")); });
  add(proto, "setPointerCapture", () => {});
  add(proto, "select", () => {});
  for (const [name, value] of Object.entries({ referrer: "", readyState: "complete", visibilityState: "visible" })) Object.defineProperty(document, name, { value, writable: true, configurable: true });
  /* Its walker knows no filter: this one goes through the pieces of text, which is all the scripts ask for. */
  set("NodeFilter", { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3 });
  document.createTreeWalker = (root, show, filter) => {
    const ok = typeof filter === "function" ? filter : filter?.acceptNode?.bind(filter), all = [];
    const walk = (n) => n.childNodes.forEach((c) => (c.nodeType === 3 ? (!ok || ok(c) === 1) && all.push(c) : c.childNodes && walk(c)));
    walk(root);
    return { currentNode: root, nextNode() { return all.length ? (this.currentNode = all.shift()) : null; } };
  };
  let active = null;
  Object.defineProperty(document, "activeElement", { get: () => (active && document.contains(active) ? active : document.body), configurable: true });
  Object.defineProperty(proto, "focus", { value() { active = this; }, writable: true, configurable: true });
  Object.defineProperty(proto, "blur", { value() { if (active === this) active = null; }, writable: true, configurable: true });
  /* A link's href is the whole address, in a browser. */
  const link = Object.getPrototypeOf(document.createElement("a"));
  Object.defineProperty(link, "href", {
    get() { const to = this.getAttribute("href"); return to === null ? "" : URL.canParse(to, location.href) ? new URL(to, location.href).href : to; },
    set(v) { this.setAttribute("href", v); },
    configurable: true
  });
  /* A list's value is its chosen option's, in a browser. */
  const select = window.HTMLSelectElement?.prototype ?? Object.getPrototypeOf(document.createElement("select"));
  const options = (el) => [...el.querySelectorAll("option")];
  const valueOf = (o) => (o.hasAttribute("value") ? o.getAttribute("value") : o.textContent.trim());
  Object.defineProperty(select, "value", {
    get() { const all = options(this), on = all.find((o) => o.hasAttribute("selected")) || all[0]; return on ? valueOf(on) : ""; },
    set(v) { options(this).forEach((o) => o.toggleAttribute("selected", valueOf(o) === String(v))); },
    configurable: true
  });
}

/* ---------------- the dice ---------------- */
/* The next dice show these, whatever their sides; after that they are real again. */
const next = [];
export function dice(...shown) { next.length = 0; next.push(...shown); }
const real = globalThis.crypto;
set("crypto", {
  getRandomValues: (to) => { if (!next.length) return real.getRandomValues(to); to[0] = next.shift() - 1; return to; },
  randomUUID: () => real.randomUUID()
});

/* ---------------- what a visitor does ---------------- */
const find = (what) => {
  const el = typeof what === "string" ? document.querySelector(what) : what;
  if (!el) throw new Error(`There is no ${what} on the page.`);
  return el;
};
const send = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));

export async function press(what) { send(find(what), "click"); await settle(); }
export async function type(what, text) { const el = find(what); el.value = text; send(el, "input"); send(el, "change"); await settle(); }
export async function pick(what, value) {
  const el = find(what);
  if (el.type === "checkbox" || el.type === "radio") el.checked = value; else el.value = value;
  send(el, "change");
  await settle();
}
export async function key(what, name) { const el = find(what), ev = new Event("keydown", { bubbles: true, cancelable: true }); ev.key = name; el.dispatchEvent(ev); await settle(); }
export async function submit(what) { send(find(what), "submit"); await settle(); }
