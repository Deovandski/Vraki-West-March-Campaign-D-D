/* The travel map page (src/scripts/map.js) as a DM uses it, with the city views (city-view.js) and a stand-in for the
   map and the planner that Vraki Atlas shares: what this site tells them, and what it does with what they say. */
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, press, pick, type, key, settle } from "./fake-page.js";

const IDS = [112, 113, 114, 115, 124, 125];
const world = {
  size: [4000, 2000], circles: IDS.map((id, i) => ({ id, x: 100 * i, y: 50, look: "cyan" })),
  routes: [{ from: "forway", to: "sanbi", circles: 6, look: "cyan", ids: IDS }],
  places: [{ id: "forway", name: "Forway", kind: "city" }, { id: "sanbi", name: "Sanbi", kind: "city" }, { id: "harbour", name: "The Harbour", kind: "landmark" }]
};
/* Keeps what it was told in globalThis.map and .plan. */
const MAP = `export async function mount(el, options) {
  const said = { options, layers: {} };
  globalThis.map = said;
  el.vrakiMap = { marks: (m) => (said.marks = m), layer: (id, on) => (said.layers[id] = on), day: (d) => (said.day = d), snow: (n) => (said.snow = n) };
}`;
const PLAN = "export async function mount(el, options) { globalThis.plan = options; el.vrakiTravel = {}; }";

const at = (x, y, more) => ({ at: [x, y], ...more });
const view = (more) => ({ format: 1, size: [640, 360], frame: { space: "world", from: [0, 0], scale: 1 }, status: "official", points: [], exits: [], pictures: { pixel: { file: "pixel/x.png" } }, ...more });
const town = view({
  status: "draft", points: [at(100, 100, { id: "harbour", ref: "harbour", kind: "dock", tall: 10 }), at(300, 200, { id: "stall", kind: "market", basis: "proposed" }), at(500, 300, { id: "hut", ref: "little", kind: "village", name: "Little village" })],
  exits: [at(0, 180, { id: "out-1", kind: "road", leads: ["forway"] }), at(640, 180, { id: "out-2", kind: "boat", leads: [] })],
  doors: [at(320, 180, { id: "gate", to: "sanbi-floor-1", arrive: "front", point: "harbour" }), at(10, 10, { id: "emb", to: "embassy", arrive: "in", access: "badge" })],
  pictures: { pixel: { file: "pixel/sanbi.png" }, hand: { file: "hand/sanbi.webp" } }
});
const floor = view({
  access: "guests", floors: [{ id: "f1", n: 1, name: "First floor", x: [0, 640], y: 180 }, { id: "f0", n: 0, name: "Dungeons", x: [0, 640], y: 360 }],
  rooms: [{ id: "kitchen", name: "Kitchen", access: "staff", area: [[0, 0], [100, 0], [100, 100], [0, 100]] }, { id: "broken", name: "x", area: [[0, 0]] }],
  doors: [at(5, 5, { id: "front", to: "sanbi", arrive: "gate" })]
});
const views = {
  format: 1, default: "pixel", bytes: 3 * 1048576, types: [{ id: "pixel", name: "Pixel", filter: "nearest" }, { id: "hand", name: "By hand" }],
  views: [{ id: "forway", files: ["forway.json", "pixel/forway.png"] }, { id: "sanbi", files: ["sanbi.json", "pixel/sanbi.png", "hand/sanbi.webp"], holds: [{ id: "little", spot: "hut" }] }],
  sides: [
    { id: "sanbi-floor-1", of: "sanbi", side: "floor", n: 1, name: "First floor", files: ["sides/sanbi-floor-1.json"] },
    { id: "embassy", side: "embassy", files: ["sides/embassy.json"], towns: [{ of: "sanbi", from: "sanbi", door: "emb" }] },
    { id: "light", of: "sanbi", side: "lighthouse", files: ["sides/light.json"] }, { id: "odd", of: "sanbi", side: "submarine", files: [] }
  ]
};
const V = "data/city-views/";
const pin = (id, x, y, more) => ({ id, x, y, name: id, text: "", ...more });
const page = await openPage("tools/map/", {
  entry: "map",
  store: { role: "dm", mapTraveled: [112], cityView: "little", campaign: { date: { month: "Moacir", day: 3, year: 1042 }, cityPins: { little: [pin("old", 320, 180)] } } },
  serve: {
    "data/world-map.json": world, "data/vraki/map/vraki-map.js": MAP, "data/vraki/map/vraki-travel.js": PLAN, "data/vraki/index.json": { format: 1, pictures: ["data/a.webp"], bytes: 2097152 },
    "data/map-words.json": { format: 1, words: { hello: "Hello" }, names: { "places/forway": "Forway" }, links: {} },
    [V + "index.json"]: views, [V + "forway.json"]: view({}), [V + "sanbi.json"]: town, [V + "sides/sanbi-floor-1.json"]: floor,
    [V + "sides/embassy.json"]: view({ doors: [at(1, 1, { id: "in", to: "back" })], towns: { sanbi: { general: "Nobody Special" } } })
  }
});
await settle();
const $ = (what) => document.querySelector(what), all = (what) => [...document.querySelectorAll(what)];
const text = (what) => $(what).textContent.replace(/\s+/g, " ").trim();
const state = () => VW.store.state, pins = (id) => state().campaign.cityPins[id];
const press$ = (list, x, y) => $(".world-map").dispatchEvent(Object.assign(new CustomEvent("vraki-map:press", { detail: { list, id: x } }), { y }));

test("The shared map: this site's layers, words and the campaign's day", () => {
  assert.equal($(".map-viewer"), null, "the campaign's own picture makes room for it");
  assert.ok(map.options.on.every((id) => map.options.offer.includes(id)));
  assert.equal(map.options.words.hello, "Hello");
  assert.deepEqual(map.options.day, [3, 3, 1042]);
  assert.deepEqual(plan.paces, [1, 2, 3]);
  assert.match(text("[data-map-save]"), /2 MB|pictures/);
});

test("The route picked is ringed, and a DM marks it as traveled", async () => {
  assert.deepEqual(map.marks, { ringed: IDS, done: [112] });
  assert.match(text("[data-mc-route]"), /#112, #113, #114, #115, #124, #125/);
  assert.equal(text("[data-mc-count]"), "1 circle marked as traveled · 1 of 6 on this route");
  await press('[data-action="mc-mark"]');
  assert.deepEqual(state().mapTraveled, IDS);
  await press('[data-action="mc-unmark"]');
  assert.equal(text("[data-mc-count]"), "No circles marked as traveled yet.");
});

test("Swapping the route turns its circles round, and the map isn't loaded again", async () => {
  const before = $(".world-map");
  await press('[data-action="rf-swap"]');
  assert.deepEqual([state().mapRoute.from, state().mapRoute.to], ["Sanbi", "Forway"]);
  assert.deepEqual(map.marks.ringed, [...IDS].reverse());
  assert.equal($(".world-map"), before);
  await pick('[data-bind="mapRoute.to"]', "Sanbi");
  assert.match(text(".rf-out"), /Pick two different places/);
  await pick('[data-bind="mapRoute.to"]', "Forway");
});

test("A circle pressed on the map is marked only when the DM asked for it", async () => {
  press$("circles", "113");
  assert.deepEqual(state().mapTraveled, []);
  await pick('[data-bind="mapPressMark"]', true);
  press$("circles", "113"); press$("places", "7"); press$("circles", "112");
  assert.deepEqual(state().mapTraveled, [112, 113]);
  press$("circles", "113");
  assert.deepEqual(state().mapTraveled, [112]);
  page.yes = false;
  await press('[data-action="mc-clear"]');
  assert.deepEqual(state().mapTraveled, [112], "the DM said no");
  page.yes = true;
  await press('[data-action="mc-clear"]');
  assert.deepEqual(state().mapTraveled, []);
});

test("The season is the campaign's date, and the snow is the DM's", async () => {
  assert.match(text("[data-season-now]"), /Moacir.*: Fall/);
  await pick('[data-bind="mapSnow"]', "40");
  assert.equal(map.snow, 0.4);
  await pick('[data-bind="mapSeason"]', false);
  assert.equal(map.layers.seasons, false);
  await pick('[data-bind="mapNumbers"]', true);
  assert.equal(map.layers.numbers, true);
});

/* ---------------- the city views ---------------- */
test("City views: a village that is a spot in another's picture opens that one", () => {
  assert.equal(state().cityView, "sanbi");
  assert.deepEqual(all('[data-bind="cityView"] option').map((o) => o.textContent.trim()), ["Forway", "Sanbi", "Sanbi"]);
  assert.match(text("[data-cv-pinned]"), /Sanbi.*\(1\)/);
  const actions = (id) => map.options.actions({ list: "places", id }).map((a) => a.words);
  assert.deepEqual([actions("sanbi"), actions("little"), actions("harbour")], [["City view", "Lighthouse"], ["City view"], []]);
  assert.deepEqual(map.options.actions({ list: "circles", id: "sanbi" }), []);
});

test("City views: what the script offers a page", () => {
  assert.deepEqual(CityView.views("sanbi").map((v) => v.id), ["sanbi", "embassy@sanbi", "sanbi-floor-1", "light"]);
  assert.equal(CityView.has("nowhere"), false);
  assert.ok(CityView.files().every((f) => f.includes(V)));
});

test("City views: the spots, the ways out, the doors and the notes", async () => {
  CityView.open("little");
  await settle();
  const said = text("dialog.city-view");
  assert.match(text("#city-view-title"), /^Sanbi/);
  for (const words of ["The Harbour", "Market *", "Little", "Road to Forway", "Boat lane", "First floor", "Badge needed", "A draft", "placed by guess"]) assert.ok(said.includes(words), words);
  assert.equal($('[data-cv-spot="hut"]').getAttribute("aria-pressed"), "true", "the village asked for is picked");
  await press('[data-cv-spot="harbour"]');
  assert.equal($('[data-cv-spot="hut"]').getAttribute("aria-pressed"), "false");
  assert.ok($(".city-view__mark.is-picked"));
  await pick("[data-cv-look]", "hand");
  assert.match($(".map-viewer__img").getAttribute("src"), /hand\/sanbi\.webp$/);
});

test("City views: a village's old pins lie around its spot, and move in with the first change", async () => {
  assert.equal(all("[data-cv-pin]").length, 1);
  await press("[data-cv-pin]");
  await type('[data-cv-field="name"]', "Ambush");
  assert.equal(text("[data-cv-pin-name]"), "Ambush");
  assert.deepEqual(pins("little"), undefined);
  const [p] = pins("sanbi");
  assert.deepEqual([p.name, p.x, p.y, p.on.near.length], ["Ambush", 500, 300, 3]);
  assert.match(text("[data-cv-pinned]"), /Sanbi · From above \(1\)/);
});

test("City views: with the numbers off, no note is left on the page", async () => {
  await type('[data-cv-field="text"]', "Three bandits");
  await pick("[data-cv-numbers]", false);
  assert.doesNotMatch($("dialog.city-view").innerHTML, /Ambush|Three bandits/);
  assert.equal($(".map-viewer__layer .is-pin"), null);
  await pick("[data-cv-numbers]", true);
  assert.match(text("[data-cv-mine]"), /Ambush/);
  await pick("[data-cv-pins]", false);
  assert.doesNotMatch($("dialog.city-view").innerHTML, /Ambush/);
  await pick("[data-cv-pins]", true);
});

test("City views: a pin is put down with a press or Enter, moved and deleted", async () => {
  const size = (el) => { el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1280, height: 720 }); };
  const box = $(".map-viewer__box"); size(box); size($(".map-viewer__stage"));
  const send = async (x, y) => { for (const kind of ["pointerdown", "click"]) box.dispatchEvent(Object.assign(new Event(kind, { bubbles: true }), { clientX: x, clientY: y })); await settle(); };
  await press("[data-cv-add]");
  assert.match(text("[data-cv-mine]"), /Press the picture/);
  await send(400, 400);
  assert.deepEqual(pins("sanbi").slice(-1).map((p) => [p.x, p.y]), [[200, 200]]);
  await press("[data-cv-move]");
  await key(box, "Enter");
  assert.deepEqual(pins("sanbi").slice(-1).map((p) => [p.x, p.y]), [[320, 180]]);
  await press("[data-cv-add]");
  await press("[data-cv-stop]");
  assert.equal(pins("sanbi").length, 2);
  const asked = page.asked.length;
  await press("[data-cv-delete]");
  assert.deepEqual([pins("sanbi").length, page.asked.length], [1, asked], "an empty pin goes without a question");
  await send(600, 400);
  assert.equal($('[data-cv-spot="stall"]').getAttribute("aria-pressed"), "true", "a press near a spot picks it");
  await send(1200, 20);
  assert.equal($('[data-cv-spot="stall"]').getAttribute("aria-pressed"), "true", "and one near nothing leaves it");
  await press("[data-cv-pin]");
  page.yes = false;
  await press("[data-cv-delete]");
  assert.equal(pins("sanbi").length, 1);
  page.yes = true;
});

test("City views: a pin keeps its spot when the picture is drawn again", async () => {
  state().campaign.cityPins.forway = [pin("a", 100, 100, { on: { space: "world", from: [-50, 0], scale: 2, near: [] } }), pin("b", 7, 8, { on: "nonsense" })];
  CityView.open("forway");
  await settle();
  const marks = all(".map-viewer__layer .is-pin").map((g) => g.getAttribute("transform").match(/translate\(([^)]*)\)/)[1]);
  assert.ok(marks.includes("9 50"), marks.join(" and "));   // (100 / 2 - 50, 100 / 2), and never off the picture
});

test("City views: a door leads to the other view and back out", async () => {
  CityView.open("sanbi");
  await settle();
  await press("[data-cv-door=\"0\"]");
  assert.match(text("#city-view-title"), /First floor/);
  const said = text("dialog.city-view");
  for (const words of ["Floor 1: First floor", "Underground: Dungeons", "Kitchen Staff only", "Invited guests only."]) assert.ok(said.includes(words), words);
  await press("[data-cv-spot=\"room:kitchen\"]");
  assert.ok($(".city-view__area"));
  await press("[data-cv-door=\"0\"]");
  assert.equal($('[data-cv-spot="harbour"]').getAttribute("aria-pressed"), "true", "one stands at the door now");
  await press("[data-cv-door=\"1\"]");
  assert.match(text("dialog.city-view"), /The general here: Nobody Special/);
  await press("[data-cv-view=\"light\"]");
  assert.match(text("dialog.city-view"), /couldn’t load/);
});

test("City views: a player's page knows of no pins", async () => {
  CityView.open("sanbi");
  await settle();
  state().role = "player";
  CityView.open("sanbi");
  await settle();
  assert.equal($("[data-cv-mine]"), null);
  assert.doesNotMatch($("dialog.city-view").innerHTML, /Ambush|\bpins?\b/i);
  await press("[data-cv-close]");
  await VW.app.render(); await settle();
  assert.equal($("[data-cv-pinned]"), null);
  assert.equal($('[data-action="mc-mark"]'), null);
  press$("circles", "113");
  assert.deepEqual(state().mapTraveled, []);
});

test("A route goes on to the travel planner", async () => {
  state().role = "dm";
  await VW.app.render(); await settle();
  const before = state().trips.length;
  await press('[data-action="rf-plan"]');
  await settle();
  const trip = state().trips.at(-1);
  assert.deepEqual([state().trips.length, trip.from, trip.to, trip.circles.length], [before + 1, "Sanbi", "Forway", 6]);
});
