/* The reusable pieces of the site (README.md › Reusable components), each on a small page written here: no build needed. */
import test from "node:test";
import assert from "node:assert/strict";
import { openHtml, press, key, settle } from "./fake-page.js";

const LANGUAGES = JSON.stringify([{ code: "en", name: "English" }, { code: "ja", name: "日本語", english: "Japanese", coverage: 0.956 }, { code: "ar", name: "العربية", dir: "rtl", coverage: 1 }]);
const page = await openHtml(`<!doctype html><html lang="en"><head><title>A page</title></head><body>
  <div data-pixel-loader data-wait-for="app:ready"><p class="pixel-loader__bubble">Please wait</p>
    <script type="application/json" class="pixel-loader__shapes">[{"t":"rect","x":3,"y":4,"w":5,"h":2,"c":"#333333"},{"t":"ellipse","cx":16,"cy":16,"rx":5,"ry":3,"c":"#aa0000"},{"t":"poly","pts":[[20,20],[28,20],[24,28]],"c":"#00aa00"},{"t":"px","pts":[[1,1]],"c":"#0000aa"}]</script></div>
  <main><img id="one" src="/photos/2026-12-05-tree.jpg" alt="A tree"><img id="two" src="/b.jpg" alt="A boat" data-date-label="Circa 2013"><img id="plain" src="/c.jpg" alt=""><img id="icon" src="/d.png" alt="Tiny" width="16">
    <div data-no-zoom><img id="map" src="/e.jpg" alt="A map"></div><a id="link" href="/f.png">The full map</a><a id="away" href="/g.html">Elsewhere</a>
    <a id="g1" data-gallery="set" data-caption="The first, in May" href="/g1"><img src="/s1.jpg" alt="First"></a><a id="g2" data-gallery="set" href="/g2"><img src="/s2.jpg" alt="Second"></a></main>
  <dialog id="photo-viewer"><span class="pv-enlarge" hidden>Enlarge</span><button class="pv-close">×</button><button class="pv-prev">‹</button>
    <figure class="pv-fig"><img alt=""><figcaption><span class="pv-text"></span><time class="pv-date"></time></figcaption></figure><button class="pv-next">›</button></dialog>
  <nav id="side" data-side-drawer><a href="#here">Here</a></nav><button id="menu" data-side-drawer-toggle="side">Menu</button>
  <div id="install" data-install-app></div><div id="share" data-share-page></div>
  <button id="pwa" data-pwa-install>Install</button><p id="status" data-pwa-status></p><button id="save" data-pwa-save="/a.jpg| /b.jpg" data-pwa-saved="All here">Save</button>
  <div id="langs" data-languages='${LANGUAGES}'></div></body></html>`);
globalThis.matchMedia = (query) => ({ matches: /max-width/.test(query), addEventListener() {} });   // a phone, in the browser
for (const el of document.querySelectorAll("img, a")) el.getClientRects = () => [{}];
for (const name of ["photo-viewer", "side-drawer", "install-app", "share-page", "pwa", "pixel-loader", "lang-picker"]) await import(`../src/scripts/${name}.js`);
await settle();
const $ = (what) => document.querySelector(what), text = (what) => $(what).textContent.trim();
const windowEvent = (type, more) => window.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), more));

test("The loading screen: its drawing is crisp pixels, and it lifts once the page is ready", async () => {
  const cover = $("[data-pixel-loader]");
  const colours = [...new Set([...cover.querySelectorAll("svg [fill]")].map((r) => r.getAttribute("fill").toLowerCase()))];
  for (const c of ["#333333", "#aa0000", "#00aa00", "#0000aa", "#111"]) assert.ok(colours.includes(c), `${c} in ${colours}`);
  document.dispatchEvent(new CustomEvent("app:ready"));
  await new Promise((r) => setTimeout(r, 1700));
  assert.ok(!cover.isConnected || cover.hidden || cover.className.includes("is-"), cover.className);
});

test("The photo viewer: which pictures open", () => {
  const opens = [...document.querySelectorAll("main img")].filter((i) => i.hasAttribute("data-photo-viewer")).map((i) => i.id);
  assert.deepEqual(opens, ["one", "two"]);
  assert.equal($("#one").getAttribute("aria-label"), "Enlarge: A tree");
});

test("The photo viewer: words, dates and the next picture", async () => {
  await press("#one");
  assert.ok($("#photo-viewer").hasAttribute("open"));
  assert.deepEqual([text(".pv-text"), text(".pv-date"), $(".pv-date").getAttribute("datetime")], ["A tree", "December 5, 2026", "2026-12-05"]);
  await press(".pv-next");
  assert.deepEqual([text(".pv-text"), text(".pv-date")], ["A boat", "Circa 2013"]);
  await key("#photo-viewer", "ArrowLeft");
  await key("#photo-viewer", "ArrowLeft");
  assert.equal(text(".pv-text"), "The full map", "it goes round, and a link to a picture counts");
  await press("#photo-viewer");
  assert.equal($("#photo-viewer").hasAttribute("open"), false);
  assert.equal(document.activeElement.id, "one", "the focus goes back");
});

test("The photo viewer: a gallery keeps to itself, and its caption holds the date", async () => {
  await press("#g1");
  assert.deepEqual([text(".pv-text"), $(".pv-date").hidden], ["The first, in May", true]);
  await press(".pv-prev");
  assert.equal(text(".pv-text"), "Second");
  await press(".pv-next");
  assert.equal(text(".pv-text"), "The first, in May");
  await press("#photo-viewer");
  await press("#away");
  assert.equal($("#photo-viewer").hasAttribute("open"), false, "any other link is only a link");
  await key("#two", "Enter");
  assert.equal(text(".pv-text"), "A boat");
  await press("#photo-viewer");
});

test("The side drawer: opens, closes and says so", async () => {
  const open = () => [$("#side").classList.contains("is-open"), $("#menu").getAttribute("aria-expanded")];
  assert.deepEqual(open(), [false, "false"]);
  await press("#menu");
  assert.deepEqual(open(), [true, "true"]);
  await key("#side", "Escape");
  assert.deepEqual(open(), [false, "false"]);
  await press("#menu");
  await press(".side-drawer__backdrop");
  assert.deepEqual(open(), [false, "false"]);
  await press("#menu");
  await press("#side a");
  assert.deepEqual(open(), [false, "false"]);
});

test("Installing: how to do it, then a button once the browser offers it", async () => {
  assert.match(text("#install .install-app__note"), /Chrome, Edge/);
  assert.deepEqual([$("#pwa").hidden, $(".install-app__btn").hidden], [true, true]);
  let asked = 0;
  windowEvent("beforeinstallprompt", { prompt: async () => void asked++, userChoice: Promise.resolve({ outcome: "accepted" }) });
  assert.deepEqual([$("#pwa").hidden, $(".install-app__btn").hidden, PWA.installable], [false, false, true]);
  await press("#pwa");
  await press(".install-app__btn");
  assert.equal(asked, 2);
  assert.deepEqual([$("#pwa").hidden, $(".install-app__btn").hidden], [true, true]);
  assert.match(text("#install"), /Installed!/);
  windowEvent("appinstalled");
  assert.equal(PWA.installable, false);
});

test("Sharing: the device's own sheet, or a copied link, or the address", async () => {
  const shared = [];
  navigator.share = async (data) => void shared.push(data);
  await press(".share-page__btn");
  assert.deepEqual(shared, [{ title: "A page", url: location.href }]);
  navigator.share = async () => { throw Object.assign(new Error(), { name: "AbortError" }); };
  await press(".share-page__btn");
  assert.equal(text(".share-page__note"), "", "closing the sheet is no mistake");
  delete navigator.share;
  await press(".share-page__btn");
  assert.deepEqual([page.copied, text(".share-page__note")], [location.href, "Link copied. Paste it anywhere."]);
  navigator.clipboard.writeText = async () => { throw new Error(); };
  await press(".share-page__btn");
  assert.ok(text(".share-page__note").includes(location.href));
});

test("Offline: the status line, and a button that saves files with the worker", async () => {
  navigator.onLine = false;
  windowEvent("offline");
  assert.match(text("#status"), /offline/);
  navigator.onLine = true;
  windowEvent("online");
  let answer = { saved: 1, failed: 1 }, sent = null;
  const controller = { postMessage(msg, [port]) { sent = msg; port.postMessage(answer); port.close(); } };
  navigator.serviceWorker = { controller, ready: Promise.resolve({ active: controller }), register: async () => {} };
  await press("#save"); await settle(10);
  assert.deepEqual(sent, { type: "save", urls: ["/a.jpg", "/b.jpg"] });
  assert.equal(text("#save"), "Saved 1 of 2. Try again online for the rest.");
  answer = { saved: 2 };
  await press("#save"); await settle(10);
  assert.deepEqual([text("#save"), $("#save").disabled], ["All here", true]);
  PWA.start();
  await settle();
  assert.equal(text("#status"), "Ready to use offline on this device.");
});

test("The language list: how far each one is, and the arrow keys", async () => {
  LanguagePicker.mount($("#langs"));
  const all = [...document.querySelectorAll(".lang-picker__opt")];
  assert.deepEqual(all.map((b) => b.getAttribute("aria-checked")), ["true", "false", "false"]);
  assert.match(all[1].textContent, /95% translated/);
  assert.doesNotMatch(all[2].textContent, /%/);
  all[0].focus();
  await key(all[0], "ArrowUp");
  assert.equal(document.activeElement, all[2]);
  await key(all[2], "Home");
  assert.equal(document.activeElement, all[0]);
  await press(all[0]);
  assert.equal(page.moved.length, 0);
  await press(all[1]);
  assert.match(page.moved.at(-1), /\?lang=ja$/);
});
