/* Vraki West March site: the roads of the travel map (VW.routes), without the map itself: the fewest circles between two
   places, what each circle on the way is (its number, danger, Hash band, boat or land), and the fares. The numbers come
   from Maps/README.md's route table and from the lore site's data/world-map.json and data/travel.json, which the deploy
   copies; without those two the circles just have no number. The travel map and the travel planner use it. */
import { fileUrl } from "../lib/pages.js";
import "./i18n.js";
import "./core.js";
import "./content.js";
(function () {
  "use strict";
  const VW = window.VW;
  const { esc } = VW.util;
  const { __ } = VW.i18n;
  const circles = (n) => __.n(n, "{n} circle", "{n} circles");
  const nm = (p) => VW.content.nameL(p);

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
  /* ---------------- road circles (world-map.json) ---------------- */
  const WORLD = { url: fileUrl("data/world-map.json"), page: "https://www.husbandoutworld.com/lore/map/" };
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
      faresP = fetch(fileUrl("data/travel.json"))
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

  VW.routes = { places, find, toCircles, describe, regionId, world, fares, circleIds, attachDanger, dangerLevel, WORLD, key, same };
})();
