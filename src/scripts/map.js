/* Vraki West March site: the travel map page and route lengths.
   The routes come from the "Route lengths" table in Maps/README.md, so the Markdown stays the only place
   the numbers live. VW.routes finds the fewest circles between two places (adding up legs through towns)
   and turns a route into circles for the travel planner.
   The map itself, and the trip planner under it, are Vraki Atlas's: the one map that every website of the project shares
   (data/vraki/, copied by tools/shared-map.js in the Pages workflow and never edited here). This page says which layers
   are on and drives it: it rings the chosen route, marks traveled circles, shows the numbers, and adds buttons of its own
   to what the map says about a place. Its links to the World Lore, and its words and names in the reader's language, come
   from the lore site (data/map-words.<lang>.json); the road circles' numbers, roads and danger too (data/world-map.json,
   issue #44). When the map is missing, the page shows the campaign's own map picture in MapViewer instead.
   Seasons: the map shows the season of the campaign's own date. Snow is weather, so the DM says how much there is.
   City views: every city, kingdom and village from above (src/scripts/city-view.js), opened from a list here or from the
   place's own line on the map. The deploy copies them from the lore site (tools/city-views.js); without them the page
   doesn't mention them. */
import { fileUrl } from "../lib/pages.js";
import { MAP, mapFigure, viewerText } from "../lib/travel-map.js";
import "./i18n.js";
import "./core.js";
import "./content.js";
import "./app.js";
import "./calendar.js";
import "./map-routes.js";
import "./map-viewer.js";
import "./city-view.js";
(function () {
  "use strict";
  const VW = window.VW;
  const { esc, encPath } = VW.util;
  const store = VW.store;
  const app = VW.app;
  const { __, N_ } = VW.i18n;
  const nm = (p) => VW.content.nameL(p);
  const circles = (n) => __.n(n, "{n} circle", "{n} circles");

  const { places, find, describe, world, circleIds, WORLD, key, same } = VW.routes;
  // Vraki Atlas's map and trip planner. The planner goes from/to anywhere on the map, with the days and the cost by the
  // World Lore's travel rules, and draws the way on the map.
  const ATLAS = { map: fileUrl("data/vraki/map/vraki-map.js"), planner: fileUrl("data/vraki/map/vraki-travel.js"), names: fileUrl("data/vraki/map/words.json") };

  /* ---------------- the shared map ---------------- */
  // What is on when the map is first opened, and what the Layers list has. The numbers and the seasons have a switch of
  // their own on this page. What a reader changes in the list is kept in the browser (vraki-west-march:map).
  const ON = ["towns", "cities", "villages", "pois", "landmarks", "roads"];
  const OFFER = [...ON, "banners", "unnamed", "small-roads", "measures", "districts", "zones", "water", "economy", "lands", "creatures", "factions", "danger"];
  const bring = (file) => import(/* @vite-ignore */ file);
  const json = (file) => fetch(file).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  // The map's words and names in the reader's language, and where things lead in the World Lore. The lore site has them
  // from its own translations; a name it doesn't have yet is spelled as this site's glossary does.
  let wordsP = null;
  function mapWords() {
    if (!wordsP) {
      const lang = VW.i18n.lang, en = lang === "en";
      wordsP = Promise.all([json(fileUrl("data/map-words" + (en ? "" : "." + lang) + ".json")), en ? null : json(ATLAS.names)]).then(([lore, english]) => {
        const names = {};
        Object.entries((english && english.names) || {}).forEach(([k, name]) => { if (!k.startsWith("kinds/") && nm(name) !== name) names[k] = nm(name); });
        const its = lore && lore.format === 1 ? lore : {};
        return { words: its.words || {}, names: Object.assign(names, its.names), links: its.links || {} };
      });
    }
    return wordsP;
  }

  /* ---------------- seasons ---------------- */
  // The campaign's date, on the map: which trees have turned, and the DM's snow.
  const SEASONS = [N_("Spring"), N_("Summer"), N_("Fall"), N_("Winter")];   // the Vraki months, in order
  const today = () => {
    const d = store.state.campaign.date;
    return VW.calendar.addDays({ month: d.month, day: d.day, year: Math.max(1, VW.util.num(d.year, 1042)) }, 0);
  };
  const monthOf = (d) => VW.calendar.MONTHS.findIndex((x) => x[0] === d.month);
  const onMap = (d) => [d.day, monthOf(d) + 1, d.year];
  const theMap = (m) => { const el = m.querySelector(".world-map"); return el && el.vrakiMap; };
  // Set by hand, not with the page, so the map keeps its zoom while the snow is moved.
  function drawSeason(m) {
    const map = theMap(m), panel = m.querySelector(".map-season");
    if (!map || !panel) return;   // the campaign's own picture has no seasons
    const s = store.state, date = today();
    panel.hidden = false;
    panel.querySelector("[data-season-now]").innerHTML = "<b>" + esc(VW.calendar.fmtDate(date, true)) + "</b>: " + esc(__(SEASONS[monthOf(date)]));
    map.day(onMap(date));
    map.snow(VW.util.num(s.mapSnow) / 100);
    map.layer("seasons", s.mapSeason !== false);
  }

  /* ---------------- city views ---------------- */
  // A spot with no name of its own shows what it is; a kind that isn't here shows as the data spells it.
  const SPOTS = {
    landmark: N_("Landmark"), workshop: N_("Workshop"), market: N_("Market"), dock: N_("Dock"), pier: N_("Pier"), lender: N_("Moneylender"),
    "tribe-hut": N_("Tribe hut"), camp: N_("Camp"), inn: N_("Inn"), gate: N_("Gate"), trader: N_("Trader"), restaurant: N_("Restaurant"),
    embassy: N_("Embassy"), scientist: N_("Scientist"), lighthouse: N_("Lighthouse"), home: N_("A home"), "food-stall": N_("Food stall"), tailor: N_("Tailor"), stairs: N_("Stairs"), elevator: N_("Elevator")
  };
  // The rooms, floors and spots inside a building, as Vraki Atlas spells them, so they can be translated. One that isn't here is a name
  // (High-Gandew, a general): it shows as the glossary spells it, and in English when the glossary doesn't have it.
  const INSIDE = new Set([
    N_("Administration"), N_("Administration, library and contract room"), N_("Adventurer lounge"), N_("Adventurer lounge and quest boards"),
    N_("Atrium"), N_("Badge repository"), N_("Badges"), N_("Bahyum village"), N_("Bank"), N_("Bank and badges"), N_("Bar"), N_("Bathroom"),
    N_("Bedroom"), N_("Castle Gate"), N_("Cleanup desk"), N_("Common area"), N_("Communal toilets"), N_("Contract room"), N_("Courtroom"),
    N_("Dining room"), N_("Drinking parlor"), N_("Dungeons"), N_("Feast hall"), N_("Feast table"), N_("Fireplace"), N_("First floor"),
    N_("Great hall"), N_("Guards' quarters"), N_("King-maid's office"), N_("Kingdom and city officials"), N_("Kitchen"), N_("Laboratory"),
    N_("Library"), N_("Living room"), N_("Living room of the monarchy"), N_("Loan desk"), N_("Loft"), N_("Lookout"), N_("Monarchy office"),
    N_("Prosperity Treaty"), N_("Quest boards"), N_("Research"), N_("Research and badge repository"), N_("Sapphire adventurers"), N_("Second floor"),
    N_("South Tower"), N_("South Tower, third floor"), N_("Southeast Tower"), N_("Southwest Tower"), N_("Storage"), N_("The Alcohol King's room"),
    N_("The Courtroom Scientist's study"), N_("The Farm King's room"), N_("The Leaders' rooms"), N_("The general's room"), N_("Upper atrium"),
    N_("Winga mail"), N_("Winga rest")
  ]);
  function wayOut(kind, place) {
    if (!place) return kind === "boat" ? __("Boat lane") : kind === "trail" ? __("Trail") : __("Road");
    return kind === "boat" ? __("Boat to {place}", { place }) : kind === "trail" ? __("Trail to {place}", { place }) : __("Road to {place}", { place });
  }
  const CV = window.CityView;
  CV.setup({ base: fileUrl("data/city-views/") });
  // The DM's own pins and notes on a city view: kept with the campaign, so they're in the save file, and there for a DM
  // only (null in player mode, where the view doesn't mention pins at all).
  const DM_PINS = {
    get: (id) => (store.state.role === "dm" ? store.state.campaign.cityPins[id] || [] : null),
    set(id, list) {
      if (store.state.role !== "dm") return;
      if (list.length) store.state.campaign.cityPins[id] = list; else delete store.state.campaign.cityPins[id];
      store.save();
      drawPinned();
    },
    first: (id) => firstPictures().then((d) => (Object.prototype.hasOwnProperty.call(d.views, id) ? d.views[id] : null))
  };
  // What the first pictures looked like, for the pins put on them before a pin kept that itself. Rejects without a connection.
  let firstP = null;
  function firstPictures() {
    if (!firstP) {
      firstP = fetch(fileUrl("site/city-pins-first.json")).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
      firstP.catch(() => { firstP = null; });
    }
    return firstP;
  }
  // Where the DM has pins, as buttons in the City views panel.
  async function drawPinned() {
    const cv = await cityViews();
    const el = document.querySelector("[data-cv-pinned]");
    if (!el || !cv) return;
    const list = store.state.role === "dm" ? CV.views().filter((v) => CV.pins(v))
      .map((v) => Object.assign({ name: cv.title(v.of) + (CV.views(v.of).length > 1 || v.side !== "above" ? " · " + CV.label(v) : "") }, v))
      .sort((a, b) => a.name.localeCompare(b.name, VW.i18n.lang)) : [];
    el.innerHTML = list.length ? `<p class="muted small">${__("Your pins:")}</p><p class="btn-row">${list.map((v) => `<button type="button" class="btn small" data-city-view="${esc(v.of)}" data-view="${esc(v.id)}">${esc(v.name)} (${CV.pins(v)})</button>`).join("")}</p>` : "";
  }
  // The index of the city views (null when the deploy had none), with CityView told the names on the lore's map.
  let viewsP = null;
  function cityViews() {
    if (!viewsP) {
      viewsP = Promise.all([CV.ready(), world()]).then(([index, w]) => {
        if (!index) { viewsP = null; return null; }
        const by = new Map(((w && w.places) || []).map((p) => [p.id, p]));
        const name = (id) => (by.has(id) ? nm(by.get(id).name) : /^unnamed-/.test(id) ? __("a village with no name yet") : id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
        const title = (id) => (!by.has(id) && /^unnamed-/.test(id) ? __("Unnamed village {n}", { n: id.slice(8) }) : name(id));
        const words = {
          views: __("Views"), outside: __("From outside"), above: __("From above"), inside: __("From inside"), lighthouse: __("Lighthouse"),
          embassy: __("Embassy"), grounds: __("Castle grounds"), floor: __("Floor"), tower: __("Tower")
        };
        CV.setup({
          name, title, way: wayOut, viewer: viewerText(__), kind: (k) => (SPOTS[k] ? __(SPOTS[k]) : k.replace(/-/g, " ")),
          say: (text) => (INSIDE.has(text) ? __(text) : nm(text)),
          // Forway's embassy is the lowest floors of its palace, so that view is called what the map calls the palace.
          view: (v) => (v.id === "forway-palace" && by.has("forway-forway-castle") ? name("forway-forway-castle") : ""),
          pins: DM_PINS,
          words: {
            ...words,
            pins: __("DM pins"), pinsOnly: __("Hidden from players."), showPins: __("Show my pins"), addPin: __("Add a pin"),
            place: __("Press the picture where the pin goes. With a keyboard, move the picture and press Enter to put it in the middle."),
            cancel: __("Cancel"), newPin: __("New pin"), pinName: __("Name"), pinText: __("Notes"), movePin: __("Move"), deletePin: __("Delete"),
            confirmDelete: __("Delete this pin and its notes?"),
            spots: __("Spots"), ways: __("Ways out"), doors: __("Doors"), floors: __("Floors"), rooms: __("Rooms"),
            level: __("Floor {n}: {name}"), under: __("Underground: {name}"), general: __("The general here: {name}"),
            access: {
              badge: __("Badge needed"), citizens: __("Citizens only"), guests: __("Invited guests only"), staff: __("Staff only"),
              danger: __("Dangerous"), closed: __("Closed")
            }, numbers: __("Show the numbers"), look: __("Picture"), picture: __("{place}, seen from above"),
            draft: __("A draft: the author hasn’t approved this layout yet."), guess: __("Spots marked * were placed by guess."),
            close: __("Close"), error: __("This view couldn’t load. Try again with a connection.")
          }
        });
        const list = index.views.map((v) => ({ id: v.id, name: name(v.id), city: !by.has(v.id) || by.get(v.id).kind === "city" }))
          .sort((a, b) => a.name.localeCompare(b.name, VW.i18n.lang));
        // The lighthouses are in the list too: some stand by a village that has no name and no view of its own.
        const lights = CV.views().filter((v) => v.side === "lighthouse").map((v) => ({ id: v.id, name: title(v.of), light: true }))
          .sort((a, b) => a.name.localeCompare(b.name, VW.i18n.lang, { numeric: true }));
        return { list: list.concat(lights), title, mb: Math.max(1, Math.round((index.bytes || 0) / 1048576)) };
      });
    }
    return viewsP;
  }
  function cityViewsPanel(cv, picked) {
    const group = (label, list) => (list.length ? `<optgroup label="${label}">${list.map((v) => `<option value="${esc(v.id)}"${v.id === picked ? " selected" : ""}>${esc(v.name)}</option>`).join("")}</optgroup>` : "");
    return `<section class="city-views panel" aria-labelledby="cv-h">
        <h2 id="cv-h">${__("City views")}</h2>
        <p>${__("See a city, kingdom or village from above, with its spots numbered and its ways out. Turn the numbers off to show the picture at the table.")}</p>
        <div class="frow">
          <label class="f"><span class="f-label">${__("Place")}</span><select data-bind="cityView">${group(__("Cities and kingdoms"), cv.list.filter((v) => v.city))}${group(__("Villages"), cv.list.filter((v) => !v.city && !v.light))}${group(__("Lighthouses"), cv.list.filter((v) => v.light))}</select></label>
          <button class="btn primary" data-action="cv-open">${__("Open the view")}</button>
        </div>
        ${store.state.role === "dm" ? `<p>${__("In DM mode you can put your own pins and notes on a view, for encounters and secrets. They’re saved in this browser with your campaign, and player mode never shows them.")}</p><div data-cv-pinned></div>` : ""}
        <p><button class="btn quiet" data-pwa-save="${esc(CV.files().map(encPath).join("|"))}" data-pwa-saved="${__("City views saved for offline use")}">${__("Save every city view for offline use ({n} MB)", { n: cv.mb })}</button></p>
      </section>`;
  }
  // What the map says about a place gets buttons of its own.
  function cityViewButtons({ list, id }) {
    if (list !== "places" && list !== "unnamed") return [];
    const light = CV.views(id).find((v) => v.side === "lighthouse");
    return (CV.has(id) ? [{ words: __("City view"), run: () => CV.open(id) }] : [])
      .concat(light ? [{ words: __("Lighthouse"), run: () => CV.open(id, light.id) }] : []);
  }

  // The route picked on the travel map page.
  const picked = (data) => { const r = store.state.mapRoute; return find(data, r.from, r.to); };

  /* ---------------- the map page ---------------- */
  async function render(m) {
    const [data, w, cv] = await Promise.all([VW.content.data(), world(), cityViews()]);
    const s = store.state;
    s.mapRoute = s.mapRoute || { from: "Forway", to: "Sanbi" };
    if (cv && CV.home(s.cityView)) s.cityView = CV.home(s.cityView);   // a village that's now in another place's view
    if (cv && !cv.list.some((v) => v.id === s.cityView)) s.cityView = cv.list.some((v) => v.id === "forway") ? "forway" : cv.list[0].id;
    const ps = places(data);
    const res = picked(data);
    const opt = (v) => ps.map((p) => `<option value="${esc(p)}"${same(p, v) ? " selected" : ""}>${esc(nm(p))}</option>`).join("");
    const dm = s.role === "dm";
    // The loaded world map survives a redraw of the page (picking another route), so it keeps its zoom, and so does the
    // planner, with its trip.
    const kept = theMap(m) && m.querySelector(".travel-world");
    const oldPlan = m.querySelector(".trip-planner");
    const keptPlan = oldPlan && oldPlan.vrakiTravel ? oldPlan : null;
    m.innerHTML = `<div class="page wide tool travel-map">
      <h1>${__("Travel map")}</h1>
      <p class="lede">${app.lede("map")} <a href="${app.docUrl("D&D Campaign/01 - Travel by Circles.md")}">${__("Travel by circles")}</a></p>
      <div class="travel-world" data-no-zoom>
        ${mapFigure(__)}
        <div class="world-map is-coming" id="world-map"></div>
      </div>

      <section class="map-season panel" aria-labelledby="ms-h" hidden>
        <h2 id="ms-h">${__("The season on the map")}</h2>
        <p data-season-now aria-live="polite"></p>
        <p><label class="check"><input type="checkbox" data-bind="mapSeason"${s.mapSeason !== false ? " checked" : ""}> ${__("Show the season of the campaign’s date")}</label></p>
        ${dm ? `<label class="f"><span class="f-label">${__("Snow on the map")}</span><input type="range" min="0" max="100" step="5" data-bind="mapSnow" value="${esc(VW.util.num(s.mapSnow))}"></label>
        <p class="muted small">${__("Snow comes with the weather, not with the season, so how much there is is up to you. The date is the one on the Campaign page.")}</p>` : ""}
        <p class="muted small">${__("The original world map was drawn by Mitsukiven and Feiourm. On top of it, AI was used to change its layers for the seasons, and for the transition between them.")}</p>
      </section>

      <section class="route-finder panel" aria-labelledby="rf-h">
        <h2 id="rf-h">${__("How far is it?")}</h2>
        <div class="frow">
          <label class="f"><span class="f-label">${__("From")}</span><select data-bind="mapRoute.from" data-rerender>${opt(s.mapRoute.from)}</select></label>
          <button class="icon-btn rf-swap" data-action="rf-swap" aria-label="${__("Swap from and to")}" title="${__("Swap")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h12l-3-3M17 17H5l3 3"/></svg></button>
          <label class="f"><span class="f-label">${__("To")}</span><select data-bind="mapRoute.to" data-rerender>${opt(s.mapRoute.to)}</select></label>
        </div>
        <div class="rf-out" aria-live="polite">${res ? describe(res, data) : `<p class="muted">${same(s.mapRoute.from, s.mapRoute.to) ? __("Pick two different places.") : __("No road or sea lane on the map joins these. The DM decides how many circles it's worth.")}</p>`}</div>
        ${res && dm ? `<p><button class="btn primary" data-action="rf-plan">${__("Plan this trip in the travel planner")}</button></p>` : ""}
        <p class="muted small">${__('The fewest circles, adding up legs through towns. Numbers from the <a href="{url}">route lengths table</a>.', { url: app.docUrl("Maps/README.md", "route-lengths") })}</p>
      </section>

      ${cv ? cityViewsPanel(cv, s.cityView) : ""}

      <section class="travel-plan panel" aria-label="${__("Days and cost")}">
        <div class="trip-planner"></div>
        <p class="muted" data-trip-none hidden>${__("The travel planner, with the days and the cost of a trip, comes from Vraki Atlas and couldn’t load here. The circle counts above still work.")}</p>
        <p class="muted small">${__('From the <a href="{url}">Interactive World Map</a>: the World Lore’s fares, ways to travel and nights on the road (Economy › Travel). It counts a circle as one day; the DM’s pace knob turns that into 2 or 3. Proposed numbers wait on the author.', { url: WORLD.page })}</p>
      </section>

      ${w ? `<section class="map-circles panel" aria-labelledby="mc-h">
        <h2 id="mc-h">${__("Road circles")}</h2>
        <p>${__('Every circle on the map has a number, from the series’ road tracking tool on the <a href="{url}">Interactive World Map</a>. The route you pick above is ringed on the map.', { url: WORLD.page })}</p>
        <p class="mc-route" data-mc-route></p>
        <p><label class="check"><input type="checkbox" data-bind="mapNumbers"${s.mapNumbers ? " checked" : ""}> ${__("Show every circle’s number")}</label></p>
        ${dm ? `<p><label class="check"><input type="checkbox" data-bind="mapPressMark"${s.mapPressMark ? " checked" : ""}> ${__("Mark or unmark a circle by pressing it on the map")}</label></p>` : ""}
        <p class="mc-count" data-mc-count aria-live="polite"></p>
        ${dm ? `<p class="mc-actions">${res ? `<button class="btn" data-action="mc-mark">${__("Mark this route as traveled")}</button>
          <button class="btn quiet" data-action="mc-unmark">${__("Unmark this route")}</button>` : ""}
          <button class="btn quiet" data-action="mc-clear">${__("Clear every mark")}</button></p>
        <p class="muted small">${__("Marks are saved in this browser, with your trips (and in the save file).")}</p>` : ""}
      </section>` : ""}

      <section class="route-table">
        <h2>${__("Every road and sea lane")}</h2>
        <div class="table-wrap"><table>
          <thead><tr><th scope="col">${__("From")}</th><th scope="col">${__("To")}</th><th scope="col">${__("Circles")}</th><th scope="col">${__("On the map")}</th><th scope="col">${__("Encounter table")}</th></tr></thead>
          <tbody>${data.map.routes.map((r) => `<tr><td>${esc(r.fromL || r.from)}${r.via ? " " + __("(by {place})", { place: esc(nm(r.via)) }) : ""}</td><td>${esc(r.toL || r.to)}</td><td class="num">${r.circles}</td><td>${esc(r.lookL || r.look)}</td><td>${esc(r.regionL || r.region)}</td></tr>`).join("")}</tbody>
        </table></div>
        ${data.map.edges.length ? `<h3>${__("Off the edge of the map")}</h3><ul>${data.map.edges.map((e) => `<li>${__("{from}, heading {heading}: {circles} to the edge", { from: esc(e.fromL || e.from), heading: esc(e.headingL || e.heading), circles: circles(e.circles) })}</li>`).join("")}</ul>` : ""}
      </section>
      <p class="muted small">${__('The map is Vraki Atlas’s, the same as the <a href="{url}">Interactive World Map</a> on the #HusbandOutWorld site: its places, villages, landmarks, regions (forests, highlands, lowlands, open land, swamps, water and economic), where creatures and plants live, factions and danger types. Pick what it shows under Layers, and press a place or a road circle to see what it is.', { url: WORLD.page })}</p>
      <p class="muted small">${__("Map © Deovandski Skibinski Junior, CC-BY-NC-SA-4.0.")} <a href="${MAP.full}" target="_blank" rel="noopener">${__("Full-size file for printing")}</a> (34 MB).</p>
      <p data-map-save><button class="btn quiet" data-pwa-save="${MAP.hires}" data-pwa-saved="${__("Sharp map saved for offline use")}">${__("Save the sharp map for offline zooming (2 MB)")}</button>
        <span class="muted small">${__("The map at normal zoom is already saved when the site is installed.")}</span></p>
    </div>`;
    drawPinned();
    const spot = m.querySelector(".travel-world");
    const planSpot = m.querySelector(".trip-planner");
    if (keptPlan) planSpot.replaceWith(keptPlan); else loadPlanner(planSpot);
    if (kept) spot.replaceWith(kept);
    else {
      window.MapViewer.mountAll(m);   // shown until the world map is in, and instead of it when it can't load
      loadWorld(spot, data, w);
    }
    if (w) drawCircles(m, data, w);
    drawSeason(m);
    if (kept) offerPictures(m);
  }
  // With no signal the shared map works without its pictures of the towns and the seasons, or with the ones seen before.
  // This button saves them all; before the map is in, it saves the campaign's own picture.
  async function offerPictures(m) {
    const list = await json(fileUrl("data/vraki/index.json")), spot = m.querySelector("[data-map-save]");
    if (!spot || !list || !list.pictures) return;
    spot.innerHTML = `<button class="btn quiet" data-pwa-save="${esc(list.pictures.map((f) => fileUrl("data/vraki/" + f)).join("|"))}" data-pwa-saved="${__("The map’s pictures are saved for offline use")}">${__("Save the map’s pictures for offline use: the towns and the seasons ({n} MB)", { n: Math.max(1, Math.round(list.bytes / 1048576)) })}</button>
        <span class="muted small">${__("The map without them is already saved when the site is installed.")}</span>`;
  }

  // Puts Vraki Atlas's map over the map picture. A failure leaves the picture where it is.
  async function loadWorld(el, data, w) {
    const host = el.querySelector(".world-map"), s = store.state;
    try {
      const [{ mount }, its] = await Promise.all([bring(ATLAS.map), mapWords()]);
      await mount(host, {
        ...its, on: ON, offer: OFFER, remember: "vraki-west-march:map", day: onMap(today()), snow: VW.util.num(s.mapSnow) / 100, actions: cityViewButtons
      });
    } catch (e) { host.remove(); return; }
    el.querySelector(".map-viewer").remove();
    host.classList.remove("is-coming");
    host.addEventListener("vraki-map:press", (e) => {   // a DM marking circles by pressing them
      const n = parseInt(e.detail.id, 10), s = store.state;
      if (e.detail.list !== "circles" || s.role !== "dm" || !s.mapPressMark || !Number.isFinite(n)) return;
      const set = new Set(Array.isArray(s.mapTraveled) ? s.mapTraveled : []);
      if (set.has(n)) set.delete(n); else set.add(n);
      s.mapTraveled = [...set].sort((x, y) => x - y);
      store.save();
      drawCircles(el.closest(".travel-map").parentNode, data, w);
    });
    const page = el.closest(".travel-map");
    if (!page) return;
    if (w) drawCircles(page.parentNode, data, w);
    drawSeason(page.parentNode);
    offerPictures(page);
  }
  async function loadPlanner(el) {
    try {
      const [{ mount }, { words, names }] = await Promise.all([bring(ATLAS.planner), mapWords()]);
      await mount(el, { map: "#world-map", address: false, paces: [1, 2, 3], names, words: { ...words, "trip-pace": __("Days a circle (the DM’s pace)") } });
    } catch (e) {
      el.hidden = true;
      el.parentNode.querySelector("[data-trip-none]").hidden = false;
    }
  }

  // Rings the route, marks the traveled circles and switches the numbers on the world map, and fills in the lines
  // about them, without redrawing the page (so the map keeps its zoom when marks change).
  function drawCircles(m, data, w) {
    const s = store.state;
    const res = picked(data);
    const route = circleIds(w, res);
    const traveled = Array.isArray(s.mapTraveled) ? s.mapTraveled : [];
    const map = theMap(m);
    if (map) {
      map.marks({ ringed: route, done: traveled });
      map.layer("numbers", !!s.mapNumbers);
    }
    const line = m.querySelector("[data-mc-route]");
    if (line) line.innerHTML = route.length ? __("Circles on this route, in order: {list}", { list: `<bdi dir="ltr">${route.map((id) => "#" + id).join(", ")}</bdi>` }) : "";
    const count = m.querySelector("[data-mc-count]");
    if (count) {
      const onRoute = route.filter((id) => traveled.includes(id)).length;
      count.textContent = traveled.length
        ? __.n(traveled.length, "{n} circle marked as traveled", "{n} circles marked as traveled") + (route.length ? " · " + __("{done} of {all} on this route", { done: onRoute, all: route.length }) : "")
        : __("No circles marked as traveled yet.");
    }
  }

  async function onAction(a) {
    const s = store.state;
    if (a === "cv-open") { CV.open(s.cityView); return; }
    if (a === "mc-mark" || a === "mc-unmark" || a === "mc-clear") {
      const [data, w] = await Promise.all([VW.content.data(), world()]);
      if (!w) return;
      const route = circleIds(w, picked(data));
      const set = new Set(Array.isArray(s.mapTraveled) ? s.mapTraveled : []);
      if (a === "mc-mark") route.forEach((id) => set.add(id));
      if (a === "mc-unmark") route.forEach((id) => set.delete(id));
      if (a === "mc-clear") {
        if (set.size && !confirm(__("Clear every circle marked as traveled?"))) return;
        set.clear();
      }
      s.mapTraveled = [...set].sort((x, y) => x - y);
      store.save();
      drawCircles(document.querySelector(".travel-map").parentNode, data, w);
      return;
    }
    if (a === "rf-swap") { const r = s.mapRoute; [r.from, r.to] = [r.to, r.from]; store.save(); app.rerender(); }
    if (a === "rf-plan") {
      const data = await VW.content.data();
      const res = picked(data);
      if (!res) return;
      // A page that was open during a deploy asks for a file that's gone: a fresh one knows the new name.
      try { await import("./travel.js"); } catch (e) { location.reload(); return; }
      await VW.travel.planRoute(data, res);
      app.go(app.toolUrl("travel"));
    }
  }

  async function onBind(el) {
    if (el.dataset.bind === "mapSeason" || el.dataset.bind === "mapSnow") return drawSeason(document.querySelector(".travel-map").parentNode);
    if (el.dataset.bind !== "mapNumbers") return;   // mapPressMark only needs saving, which the binding does
    const [data, w] = await Promise.all([VW.content.data(), world()]);
    if (w) drawCircles(document.querySelector(".travel-map").parentNode, data, w);
  }

  app.register("map", { render, onAction, onBind });
})();
