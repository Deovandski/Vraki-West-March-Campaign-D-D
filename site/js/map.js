/* Vraki West March site: the travel map page and route lengths.
   The routes come from the "Route lengths" table in Maps/README.md, so the Markdown stays the only place
   the numbers live. VW.routes finds the fewest circles between two places (adding up legs through towns)
   and turns a route into circles for the travel planner.
   The map itself is the lore site's Interactive World Map (issue #55): its LayerMap component and the finished
   map (data/world-map.html), copied from www.husbandoutworld.com by the Pages workflow and never edited here.
   This page only drives it through its hooks: it rings the chosen route, marks traveled circles and shows the
   numbers. The road circles' numbers and roads come from the same place (data/world-map.json, issue #44). When
   those files are missing, the page shows the campaign's own map picture in MapViewer instead.
   Seasons: the map shows the season of the campaign's own date, drawn by the lore site's SeasonMap (also copied, also
   never edited here). Snow is weather, so the DM says how much there is. Without those files the map stays in summer.
   City views: every city, kingdom and village from above (site/js/city-view.js), opened from a list here or from the
   place's own panel on the map. The deploy copies them from the lore site (tools/city-views.js); without them the page
   doesn't mention them. */
(function () {
  "use strict";
  const VW = window.VW;
  const { esc, encPath, plural } = VW.util;
  const store = VW.store;
  const app = VW.app;
  const { __, N_ } = VW.i18n;
  const nm = (p) => VW.content.nameL(p);
  const circles = (n) => __.n(n, "{n} circle", "{n} circles");

  const MAP = {
    src: "Maps/web/west-march-map-2400.jpg",
    hires: "Maps/web/west-march-map-5000.jpg",
    full: "Maps/Vraki World Map - West March.png",
    label: __("The Vraki West March travel map: the world map with coloured circles along the roads and sea lanes between places")
  };

  /* ---------------- routes ---------------- */
  function places(data) {
    const set = new Set();
    data.map.routes.forEach((r) => { set.add(r.from); set.add(r.to); });
    return [...set].sort((a, b) => a.localeCompare(b));
  }
  const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

  // Two roads can join the same two places (Triangle to Endlessfog: 15 circles, or 17 by Sandwich, issue #64).
  // A road is its two ends and its via; pairKey names the two ends either way round.
  const pairKey = (a, b) => [key(a), key(b)].sort().join("-");
  const sameRoad = (r, l) => pairKey(r.from, r.to) === pairKey(l.from, l.to) && key(r.via) === key(l.via);

  // Fewest circles from a to b. Returns { circles, legs: [{from, to, via, circles, region, look}] } or null.
  // Players pick where they're going, never the road (Deovandski, 2026-12-19): where two roads join the same
  // places the shorter is taken, and each leg carries its road's via so it's drawn and described as that road.
  function find(data, a, b) {
    const all = places(data);
    const A = all.find((p) => same(p, a)), B = all.find((p) => same(p, b));
    if (!A || !B || A === B) return null;
    const dist = { [A]: 0 }, prev = {}, done = new Set();
    while (true) {
      let u = null;
      Object.keys(dist).forEach((k) => { if (!done.has(k) && (u === null || dist[k] < dist[u])) u = k; });
      if (u === null || u === B) break;
      done.add(u);
      data.map.routes.forEach((r) => {
        const v = r.from === u ? r.to : r.to === u ? r.from : null;
        if (v === null || done.has(v)) return;
        const d = dist[u] + r.circles;
        if (dist[v] == null || d < dist[v]) { dist[v] = d; prev[v] = { u, r }; }
      });
    }
    if (dist[B] == null) return null;
    const legs = [];
    for (let v = B; v !== A; v = prev[v].u) {
      const { u, r } = prev[v];
      legs.unshift({ from: u, to: v, via: r.via || "", circles: r.circles, region: r.region, look: r.look });
    }
    return { from: A, to: B, circles: dist[B], legs };
  }

  // The encounter table id for a region name from the route table (matched by name).
  function regionId(data, name) {
    const n = String(name || "").toLowerCase();
    const r = data.regions.find((x) => x.name.toLowerCase() === n) || data.regions.find((x) => n && x.name.toLowerCase().startsWith(n.split(" ")[0]));
    return r ? r.id : "";
  }

  // Circles for the travel planner: one per circle on the route, labelled with its leg and region set.
  function toCircles(data, res, pace) {
    const out = [];
    res.legs.forEach((leg) => {
      for (let i = 0; i < leg.circles; i++) out.push({ id: VW.util.uid("c"), pace: pace || 2, region: regionId(data, leg.region), label: nm(leg.from) + " " + VW.i18n.arrow + " " + nm(leg.to) + (leg.via ? " " + __("(by {place})", { place: nm(leg.via) }) : "") });
    });
    return out;
  }

  function describe(res, data) {
    const n = res.circles;
    const leg = (l) => data.map.routes.find((r) => sameRoad(r, l)) || {};
    const via = (l) => (l.via ? " " + __("(by {place})", { place: esc(nm(l.via)) }) : "");
    return `<p class="rf-total"><b>${esc(nm(res.from))} ${VW.i18n.arrow} ${esc(nm(res.to))}: ${circles(n)}</b>${res.legs.length > 1 ? ` <span class="muted">(${res.legs.map((l) => l.circles).join(" + ")})</span>` : ""}</p>
      <p class="rf-days">${__("{fast} days at Fast · {std} at Standard · {slow} at Slow", { fast: n, std: n * 2, slow: n * 3 })}</p>
      <ol class="rf-legs">${res.legs.map((l) => `<li>${esc(nm(l.from))} ${VW.i18n.arrow} ${esc(nm(l.to))}${via(l)}: ${circles(l.circles)} <span class="muted">(${esc(leg(l).lookL || l.look)}${l.region ? "; " + esc(leg(l).regionL || l.region) : ""})</span></li>`).join("")}</ol>`;
  }

  // The map viewer's own words (its buttons and help), passed in through data-text.
  const viewerText = () => ({
    zoomIn: __("Zoom in"), zoomOut: __("Zoom out"), reset: __("Show the whole map"), fullscreen: __("Full screen"),
    full: __("Open the full-size file"), help: __("Drag to move around. Pinch, or hold Ctrl and scroll, to zoom. Double-click to zoom in. Keyboard: + and − zoom, arrow keys move, 0 shows the whole map.")
  });
  /* ---------------- road circles (world-map.json) ---------------- */
  const WORLD = {
    url: "data/world-map.json", page: "https://deovandski.github.io/vraki-atlas/",   // where readers see it since 2026-12-26
    html: "data/world-map.html", js: "data/layer-map.js", css: "data/layer-map.css"
  };
  // The lore site's travel planner (HusbandOutWorld #519), copied at deploy like the map: from/to anywhere on the map,
  // with the days and the cost by the World Lore's travel rules, drawn on the map with the chevrons of Sinoi the Fisherman.
  const PLANNER = { html: "data/travel-planner.html", data: "data/travel.json", js: "data/travel-planner.js", css: "data/travel-planner.css" };
  let worldP = null;
  function world() {
    if (!worldP) {
      worldP = fetch(WORLD.url)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => (d && Array.isArray(d.circles) && Array.isArray(d.size) && Array.isArray(d.routes) ? d : null))
        .catch(() => null);
    }
    return worldP;
  }
  // The World Lore's fares by the circle (travel.json "fares", HusbandOutWorld Travel T1): "main" pearls on the main
  // roads between the kingdoms ("main_roads"), "other" everywhere else. Null when the file isn't there.
  let faresP = null;
  function fares() {
    if (!faresP) {
      faresP = fetch(PLANNER.data)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => (d && d.fares && Array.isArray(d.fares.main_roads) ? d.fares : null))
        .catch(() => null);
    }
    return faresP;
  }
  // world-map.json names places by id ("sweetlake"); the route table by name ("Sweetlake").
  const key = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");

  // The circle numbers along a route from find(), in travel order (a circle shared by two legs counts once here).
  function circleIds(w, res) {
    const out = [];
    if (!w || !res) return out;
    res.legs.forEach((l) => {
      const r = w.routes.find((x) => sameRoad(x, l));
      if (!r || !Array.isArray(r.ids)) return;
      (key(r.from) === key(l.from) ? r.ids : r.ids.slice().reverse()).forEach((id) => { if (!out.includes(id)) out.push(id); });
    });
    return out;
  }

  // Gives a trip's circles (from toCircles, same legs and order) their map number, the lore's danger levels and their
  // Hash band (world-map.json "danger", HusbandOutWorld #426 and #435; issue #76). The levels are [bandits, nature]
  // since Hash replaced beasts (#435), [bandits, beasts, nature] before; the band (1 Most to 5 Rarest) is in the
  // published "danger" › "hash" › "bands". Returns how many it found.
  // A circle drawn deep blue (the sea), teal (a lake or a river) or deep green (the Cruro swamps) is on the
  // water (HusbandOutWorld #447 and M31), so it's
  // a boat leg (c.boat, issue #82). With `fare` (fares()), it also carries what a seat costs on its road (c.fare).
  // A circle in one of the map's zones ("zones", HusbandOutWorld M29 and M31) rolls that zone's table instead of its
  // road's: the desert's edge, the yellow circles round the golden open desert (Deovandski, 2026-12-22), rolls The
  // Desert's Edge; a sea circle rolls Sea & Islands, a lake or river circle Lakes & Rivers and a Cruro swamp circle (deep green) Cruro
  // Swamps & Sanbi Coast (Deovandski, 2026-12-22).
  // Since the lore map's zones (HusbandOutWorld World Lore Q&A › World Zoning, Deovandski, 2026-12-24) every circle on
  // the land does too: "zones" lists each table's circles, with the table's name here ("table").
  // With `data` (the campaign's parsed tables), such a circle gets that region as its own.
  function attachDanger(w, res, list, data, fare) {
    if (!w || !Array.isArray(w.routes) || !res || !Array.isArray(list)) return 0;
    const dangers = (w.danger && w.danger.circles) || {};
    const looks = new Map((w.circles || []).map((x) => [x.id, x.look]));
    const zoneOf = new Map();
    (Array.isArray(w.zones) ? w.zones : []).forEach((z) => {
      const region = data && z.table ? regionId(data, z.table) : "";
      if (region && Array.isArray(z.ids)) z.ids.forEach((id) => zoneOf.set(id, region));
    });
    const mainRoads = new Set(fare ? fare.main_roads.map(([a, b]) => pairKey(a, b)) : []);
    let i = 0, found = 0;
    res.legs.forEach((l) => {
      const r = w.routes.find((x) => sameRoad(x, l));
      const ids = r && Array.isArray(r.ids) ? (key(r.from) === key(l.from) ? r.ids : r.ids.slice().reverse()) : [];
      for (let k = 0; k < l.circles; k++, i++) {
        const c = list[i], n = ids[k], d = n != null ? dangers[String(n)] : null;
        const band = n != null && w.danger ? hashBand(w, n) : null;
        if (!c) continue;
        if (n != null) c.n = n;
        if (n != null && BOAT_LOOKS.includes(looks.get(n))) {
          c.boat = true; found++;
          if (fare) c.fare = mainRoads.has(pairKey(l.from, l.to)) ? fare.main : fare.other;
        }
        if (Array.isArray(d) && (d.length === 2 || d.length === 3)) { c.danger = d.map((x) => clampLevel(x)); found++; }
        if (band) c.hash = band;
        if (n != null && zoneOf.has(n)) { c.region = zoneOf.get(n); found++; }
      }
    });
    return found;
  }
  const hashBand = (w, n) => {
    const b = w.danger.hash && w.danger.hash.bands && w.danger.hash.bands.circles ? parseInt(w.danger.hash.bands.circles[String(n)], 10) : 0;
    return b >= 1 && b <= 5 ? b : null;
  };
  const BOAT_LOOKS = ["deep blue", "teal", "deep green"];
  const clampLevel = (x) => Math.min(3, Math.max(1, parseInt(x, 10) || 1));
  // A circle's danger level for the event roll: the DM's own pick, else the highest of the map's levels, else Low.
  const dangerLevel = (c) => (c && c.level ? clampLevel(c.level) : c && Array.isArray(c.danger) ? Math.max(...c.danger) : 1);

  // The LayerMap component's script and stylesheet, loaded the first time the map page opens (VW.loadOnce).
  const layerMap = () => VW.loadOnce("LayerMap", WORLD.js, WORLD.css);

  /* ---------------- seasons ---------------- */
  // The campaign's date, on the map: which season it is, which trees have turned, and the DM's snow. SeasonMap.cover()
  // gives a canvas that lies over the lore map's picture, so the map itself is never changed.
  const SEASONS = { src: "data/seasons/", js: "data/season-map.js", css: "data/season-map.css" };
  const SEASON = { spring: N_("Spring"), summer: N_("Summer"), fall: N_("Fall"), winter: N_("Winter") };
  let seasonP = null;
  function season() {   // null when the deploy had none, or the browser can't draw it
    if (!seasonP) seasonP = VW.loadOnce("SeasonMap", SEASONS.js, SEASONS.css).then((SM) => SM.cover(SEASONS.src)).catch(() => { seasonP = null; return null; });
    return seasonP;
  }
  // Redrawn by hand, not with the page, so the map keeps its zoom while the snow is moved.
  async function drawSeason(m) {
    const spot = m.querySelector(".travel-world"), panel = m.querySelector(".map-season");
    if (!spot || !spot.layerMap || !spot.layerMap.cover || !panel) return;   // the campaign's own picture has no seasons
    const it = await season();
    if (!it || !panel.isConnected) return;
    const s = store.state, date = s.campaign.date || { month: "Moacir", day: 1, year: 1042 };
    const on = s.mapSeason !== false, look = it.look(it.day(date.month, parseInt(date.day, 10) || 1));
    panel.hidden = false;
    panel.querySelector("[data-season-now]").innerHTML = "<b>" + esc(VW.calendar.fmtDate(date, true)) + "</b>: " + esc(look.from === look.to
      ? __(SEASON[look.to]) : __("{from} turns into {to}", { from: __(SEASON[look.from]), to: __(SEASON[look.to]) }));
    if (!on) { spot.layerMap.cover(null); return; }
    try {
      await it.show(it.day(date.month, parseInt(date.day, 10) || 1), VW.util.num(s.mapSnow) / 100);
      if (store.state.mapSeason !== false) spot.layerMap.cover(it.canvas);
    } catch (e) { spot.layerMap.cover(null); }   // a picture that isn't there: summer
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
      firstP = fetch("site/city-pins-first.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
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
          name, title, way: wayOut, viewer: viewerText(), kind: (k) => (SPOTS[k] ? __(SPOTS[k]) : k.replace(/-/g, " ")),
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
  // The place's panel on the lore's map gets a button of its own. The map says when a panel is up ("layer-map:opened").
  function cityViewButton(e) {
    const { id, body } = e.detail || {};
    const light = CV.views(id || "").find((v) => v.side === "lighthouse");
    if (!body || !(CV.has(id) || light)) return;
    const p = document.createElement("p");
    p.className = "btn-row";
    p.innerHTML = (CV.has(id) ? `<button type="button" class="btn primary" data-city-view="${esc(id)}">${__("City view")}</button>` : "") +
      (light ? `<button type="button" class="btn" data-city-view="${esc(id)}" data-view="${esc(light.id)}">${__("Lighthouse")}</button>` : "");
    body.insertBefore(p, [...body.children].find((x) => x.tagName === "H4") || null);
  }

  VW.routes = { places, find, toCircles, describe, regionId, MAP, viewerText, world, fares, circleIds, attachDanger, dangerLevel };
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
    // The loaded world map survives a redraw of the page (picking another route), so it keeps its zoom.
    const old = m.querySelector(".travel-world");
    const kept = old && old.layerMap ? old : null;
    const oldPlan = m.querySelector(".travel-plan [data-travel-planner-src]");   // and so does the planner, with its trip
    const keptPlan = oldPlan && oldPlan.querySelector("[data-travel-planner]") ? oldPlan : null;
    m.innerHTML = `<div class="page wide tool travel-map">
      <h1>${__("Travel map")}</h1>
      <p class="lede">${__("Count the circles between two places. Each circle is 1, 2 or 3 days of travel, and the DM picks which.")} <a href="${app.docHash("D&D Campaign/01 - Travel by Circles.md")}">${__("Travel by circles")}</a></p>
      <div class="travel-world" data-world-map data-without="picker" data-remember="vraki-west-march:map" data-no-zoom>
        <figure class="map-viewer" data-map-viewer data-src="${encPath(MAP.src)}" data-hires="${encPath(MAP.hires)}" data-full="${encPath(MAP.full)}" data-label="${esc(MAP.label)}" data-text="${esc(JSON.stringify(viewerText()))}"></figure>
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
        <p class="muted small">${__('The fewest circles, adding up legs through towns. Numbers from the <a href="{url}">route lengths table</a>.', { url: app.docHash("Maps/README.md", "route-lengths") })}</p>
      </section>

      ${cv ? cityViewsPanel(cv, s.cityView) : ""}

      <section class="travel-plan panel" aria-label="${__("Days and cost")}">
        <div data-travel-planner-src="${PLANNER.html}" data-src="${PLANNER.data}" data-map=".travel-world" data-address="off"
          data-paces="1,2,3" data-pace-label="${__("Days a circle (the DM’s pace)")}"><p class="muted">${__("The travel planner, with the days and the cost of a trip, comes from the #HusbandOutWorld site and couldn’t load here. The circle counts above still work.")}</p></div>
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
      <p class="muted small">${__('The map is the <a href="{url}">Interactive World Map</a> from the #HusbandOutWorld site, with its places, villages, landmarks, regions (forests, highlands, lowlands, open land, swamps, water and economic), where creatures and plants live, factions, danger types and the lands past its edge (in English for now). Pick layers in the Layers list beside the map (on a phone, the Layers tab at the bottom of the screen), and press a place or a road circle for its notes.', { url: WORLD.page })}</p>
      <p class="muted small">${__("Map © Deovandski Skibinski Junior, CC-BY-NC-SA-4.0.")} <a href="${encPath(MAP.full)}" target="_blank" rel="noopener">${__("Full-size file for printing")}</a> (34 MB).</p>
      <p><button class="btn quiet" data-pwa-save="${encPath(MAP.hires)}" data-pwa-saved="${__("Sharp map saved for offline use")}">${__("Save the sharp map for offline zooming (2 MB)")}</button>
        <span class="muted small">${__("The map at normal zoom is already saved when the site is installed.")}</span></p>
    </div>`;
    drawPinned();
    const spot = m.querySelector(".travel-world");
    const planSpot = m.querySelector(".travel-plan [data-travel-planner-src]");
    if (keptPlan) planSpot.replaceWith(keptPlan);
    else VW.loadOnce("TravelPlanner", PLANNER.js, PLANNER.css).then((TP) => TP.mountAll(m)).catch(() => {});
    if (kept) spot.replaceWith(kept);
    else {
      window.MapViewer.mountAll(m);   // shown until the world map is in, and instead of it when it can't load
      if (w) loadWorld(spot, data, w);
    }
    if (w) drawCircles(m, data, w);
    drawSeason(m);
  }

  // Swaps the map picture for the lore site's world map. A failure leaves the picture where it is.
  function loadWorld(el, data, w) {
    layerMap()
      .then((LM) => LM.load(el, WORLD.html))
      .then(() => {
        // The lore's map now starts with its road circles hidden, since the planner's chevrons show a route; the travel
        // map counts, rings and marks circles, so it keeps them on (the reader can still switch them off).
        if (el.layerMap) el.layerMap.layer("roads", true);
        el.addEventListener("layer-map:open", (e) => {   // a DM marking circles by pressing them
          const s = store.state;
          const n = parseInt(e.detail && e.detail.data && e.detail.data.n, 10);
          if (s.role !== "dm" || !s.mapPressMark || !Number.isFinite(n)) return;
          e.preventDefault();
          const set = new Set(Array.isArray(s.mapTraveled) ? s.mapTraveled : []);
          if (set.has(n)) set.delete(n); else set.add(n);
          s.mapTraveled = [...set].sort((x, y) => x - y);
          store.save();
          drawCircles(el.closest(".travel-map").parentNode, data, w);
        });
        el.addEventListener("layer-map:opened", cityViewButton);
        const page = el.closest(".travel-map");
        if (page) { drawCircles(page.parentNode, data, w); drawSeason(page.parentNode); }
      })
      .catch(() => {});
  }

  // Rings the route, marks the traveled circles and switches the numbers on the world map, and fills in the lines
  // about them, without redrawing the page (so the map keeps its zoom when marks change).
  function drawCircles(m, data, w) {
    const s = store.state;
    const res = picked(data);
    const route = circleIds(w, res);
    const traveled = Array.isArray(s.mapTraveled) ? s.mapTraveled : [];
    const world = m.querySelector(".travel-world");
    if (world && world.layerMap) {
      world.layerMap.tag("ringed", route);
      world.layerMap.tag("marked", traveled);
      world.layerMap.option("show-numbers", !!s.mapNumbers);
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
      VW.travel.planRoute(data, res);
      app.go("#/t/travel");
    }
  }

  async function onBind(el) {
    if (el.dataset.bind === "mapSeason" || el.dataset.bind === "mapSnow") return drawSeason(document.querySelector(".travel-map").parentNode);
    if (el.dataset.bind !== "mapNumbers") return;   // mapPressMark only needs saving, which the binding does
    const [data, w] = await Promise.all([VW.content.data(), world()]);
    if (w) drawCircles(document.querySelector(".travel-map").parentNode, data, w);
  }

  app.register("map", { title: N_("Travel map"), nav: N_("Travel map"), role: "player", order: 5, render, onAction, onBind });
})();
