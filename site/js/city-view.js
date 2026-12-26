/* CityView: a city, kingdom or village seen from above, in a dialog: its picture (zoom and pan), its spots numbered on
   the picture and named in a list, and its ways out, which open the next place's view. Reusable component.
   It needs MapViewer (map-viewer.js and .css) for the picture. No other libraries.

   The views are data, copied from the lore site by tools/city-views.js (made in Vraki Atlas; the format is in its
   views/README.md). When they aren't there, CityView.ready() answers null and has() is always false.

   A place can have more than one view: a mountain town from outside and from inside, a lighthouse up close, the inside of
   its embassy, its castle floor by floor. It opens from outside when it can, buttons over the picture (a menu, when there
   are many) change the view, and each view has pins of its own. The doors of a view lead to the place's other views, and
   one comes out at the door on the other side. A building many towns share (the embassy) is a view of each of them, so
   its doors lead back to that town, and its pins are that town's too: its view's id is "embassy@sanbi".

   A village can also be a spot in another place's view, with none of its own (Bahyum's village, beside the castle). It
   opens that view, with its spot picked, and pins from when it had its own picture show around that spot.

   Usage:
     <link rel="stylesheet" href="site/css/city-view.css">
     <script src="site/js/map-viewer.js"></script> <script src="site/js/city-view.js"></script>
     <button data-city-view="forway">See Forway</button>      any element with data-city-view opens that place
     <button data-city-view="sundeath" data-view="sundeath">…</button>   that view of it, and not the one it opens with

   Script API (window.CityView):
     .setup(options)   once, before the first view opens (every option can be left out):
        base     the folder with index.json (default "data/city-views/")
        name     (id) => the name of a place or a landmark; "" when it has none
        title    (id) => the same for a heading (name when left out)
        kind     (kind) => the word for a kind of spot ("market"), for spots with no name
        way      (kind, place) => what a way out is called ("Road to Sanbi"); place is "" when it leads nowhere named
        say      (text) => a name the data spells out ("Kitchen", "Bank", the general of an embassy), in the reader's language (as it is when left out)
        view     (view) => what a view is called, for one that words has no better name for; "" when it has none
        words    { spots, ways, doors, floors, rooms, level, under, general, access: { badge, citizens, … }, numbers, picture, draft,
                 guess, close, error, look, views, and a word for each side: outside, inside, above, embassy, … }
                 (English when left out)
        viewer   MapViewer's own words (its data-text), as an object
        pins     the reader's own pins, kept by the page: { get(id), set(id, list), first(id) }, by the view's id (a second
                 view has its own). get answers a list of { id, x, y, name, text, on } (x and y in the view's own
                 units; on is where the spots were then, so a pin keeps its spot when the picture is drawn again;
                 keep it as it is), or null for a reader who has none and
                 mustn't know of any (here, a player); then nothing about pins is written at all. set is called after
                 every change, with the whole list. Without it, or on null, a view has no pins.
                 first (can be left out) answers, as a promise, the "on" of a pin that has none
     .ready()          a promise of the index ({ default, types, views: [{ id, files, holds }], sides, bytes }), or null
     .has(id)          is there a view of this place, or one it's a spot in? (false until ready() is done)
     .home(id)         the place whose view shows it: itself, or the one it's a spot in; "" when there's none
     .views(id)        a place's views, in the order they're offered: [{ id, of, side }], side being "outside", "above",
                       "inside", "embassy", "grounds", "floor", "tower" or "lighthouse". Without an id, every view there is
     .pins(view)       how many pins the reader has on one of them
     .label(view)      what one of them is called ("From inside", "First floor")
     .files()          every file's address, to save them all for offline use
     .open(id, view)   opens it, with that one of its views (the first when left out)

   Pressing a spot in the list finds it on the picture, and the other way round. "Show the numbers" takes them off, for
   showing the picture at the table, and the reader's own pins and notes with them ("Show my pins" takes off only
   those). Floors and rooms are listed too, and pressing one outlines it. A pin is put down by pressing the picture, or with Enter in the middle of what it shows. Each background type a place has (pixel art first) can be picked when there are two.

   Accessible: a modal dialog with a heading; the lists are buttons and carry everything the picture shows; Esc or ×
   closes. It moves only through MapViewer, which respects prefers-reduced-motion. It sends nothing and saves nothing
   itself (the page keeps the pins).
   Theme with --city-view-bg, --city-view-ink, --city-view-muted, --city-view-line, --city-view-accent,
   --city-view-pin, --city-view-radius. */
(function () {
  "use strict";
  const o = {
    base: "data/city-views/", name: (id) => id, title: null, kind: (k) => k.replace(/-/g, " "), way: (k, place) => (place ? k + " to " + place : k), viewer: null, pins: null, say: (text) => text, view: null,
    words: {
      spots: "Spots", ways: "Ways out", doors: "Doors", floors: "Floors", rooms: "Rooms", level: "Floor {n}: {name}", under: "Underground: {name}", general: "The general here: {name}",
      access: { badge: "Badge needed", citizens: "Citizens only", guests: "Invited guests only", staff: "Staff only", danger: "Dangerous", closed: "Closed" }, numbers: "Show the numbers", picture: "{place}, seen from above", look: "Picture",
      views: "Views", outside: "From outside", above: "From above", inside: "From inside", embassy: "Embassy", grounds: "Castle grounds", floor: "Floor", tower: "Tower", lighthouse: "Lighthouse",
      draft: "A draft: the author hasn’t approved this layout yet.", guess: "Spots marked * were placed by guess.",
      close: "Close", error: "This view couldn’t load. Try again with a connection.",
      pins: "My pins", pinsOnly: "Only you see these.", showPins: "Show my pins", addPin: "Add a pin",
      place: "Press the picture where the pin goes. With a keyboard, move the picture and press Enter to put it in the middle.",
      cancel: "Cancel", newPin: "New pin", pinName: "Name", pinText: "Notes", movePin: "Move", deletePin: "Delete", confirmDelete: "Delete this pin and its notes?"
    }
  };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const NEAR = 16;   // how close to a mark a press on the picture has to be, in the view's own units
  let indexP = null, index = null, dlg = null, asked = 0, fresh = false, numbers = true, showPins = true, look = "", placing = null;   // placing: { move: a pin's id, or "" for a new one }

  function ready() {
    if (!indexP) {
      indexP = fetch(o.base + "index.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => (index = d && d.format === 1 && Array.isArray(d.views) && Array.isArray(d.types) ? d : null))
        .catch(() => { indexP = null; return null; });   // no signal: the next page asks again
    }
    return indexP;
  }
  // The view that shows a place: its own, or the one it's a spot in.
  const homeOf = (id) => (index && (index.views.find((v) => v.id === id) || index.views.find((v) => (v.holds || []).some((h) => h.id === id)))) || null;
  const home = (id) => (homeOf(id) || { id: "" }).id;
  const has = (id) => !!homeOf(id);
  // Every view there is. A place's own view shows it from above, or, when a second view shows a mountain town from the other
  // side of the rock, from outside or from inside.
  const ORDER = ["outside", "above", "inside", "embassy", "grounds", "floor", "tower", "lighthouse"];
  const OTHER = { outside: "inside", inside: "outside" };
  function everyView() {
    if (!index) return [];
    // A building many towns share is a view of each of them: `file` is the one it's drawn from, `from` and `door` the way back out.
    const sides = (Array.isArray(index.sides) ? index.sides.filter((s) => ORDER.includes(s.side)) : [])
      .flatMap((s) => (s.towns ? s.towns.map((t) => Object.assign({}, s, t, { id: s.id + "@" + t.of, file: s.id })) : [s]));
    return index.views.map((v) => {
      const second = sides.find((s) => s.of === v.id && OTHER[s.side]);
      return { id: v.id, of: v.id, side: second ? OTHER[second.side] : "above", files: v.files, holds: v.holds };
    }).concat(sides);
  }
  const views = (id) => everyView().filter((v) => id === undefined || v.of === id).sort((a, b) => (id === undefined ? 0 : ORDER.indexOf(a.side) - ORDER.indexOf(b.side)));
  const files = () => [...new Set(everyView().flatMap((v) => v.files.map((f) => o.base + f)))];
  const title = (id) => (o.title && o.title(id)) || o.name(id) || id;
  const label = (view) => (o.view && o.view(view)) || (view.name ? o.say(view.name) : o.words[view.side]);
  // Where a door leads: { view, arrive }, arrive being the door one comes out at.
  function through(view, door) {
    if (door.to === "back") return { view: everyView().find((x) => x.id === view.from), arrive: view.door };
    return { view: views(view.of).find((x) => (x.file || x.id) === door.to), arrive: door.arrive };
  }
  // A pin's place, kept on the picture (a save file could hold anything).
  const inside = (n, low, high) => Math.min(high, Math.max(low, Number(n) || 0));
  const at = (v, i) => (Array.isArray(v) && Number.isFinite(v[i]) ? v[i] : NaN);
  /* A view can be drawn again: closer or from further away, with its spots a little elsewhere. So a pin remembers how the
     picture was framed when it was put down, and where the three nearest spots stood (its "on"). follow() answers where it
     goes now: the same place in the town, and then as far as those spots have moved in it, the nearest one counting most. */
  function seen(v, p) {
    const f = v.frame || {};
    const near = v.points.map((s) => [s.id, s.at[0], s.at[1]]).sort((a, b) => Math.hypot(a[1] - p.x, a[2] - p.y) - Math.hypot(b[1] - p.x, b[2] - p.y)).slice(0, 3);
    return { space: f.space, from: f.from, scale: f.scale, near };
  }
  function follow(on, p, v) {
    const x = Number(p.x) || 0, y = Number(p.y) || 0, f = v.frame || {};
    if (!on || typeof on !== "object") return { x, y };
    const same = on.space === f.space && on.scale > 0 && f.scale > 0 && [on.from, f.from].every((c) => Number.isFinite(at(c, 0) + at(c, 1)));
    const now = (q) => (same ? q.map((n, i) => (n / on.scale + on.from[i] - f.from[i]) * f.scale) : q);
    const to = now([x, y]);
    let all = 0, dx = 0, dy = 0;
    (Array.isArray(on.near) ? on.near : [])
      .map((n) => ({ was: [at(n, 1), at(n, 2)], spot: Array.isArray(n) && v.points.find((s) => s.id === n[0]) }))
      .filter((n) => n.spot && n.was.every(Number.isFinite))
      .map((n) => Object.assign(n, { far: Math.hypot(n.was[0] - x, n.was[1] - y) }))
      .sort((a, b) => a.far - b.far).slice(0, 3)
      .forEach((n) => {
        const w = 1 / (n.far * n.far + 1), was = now(n.was);
        all += w; dx += w * (n.spot.at[0] - was[0]); dy += w * (n.spot.at[1] - was[1]);
      });
    const tidy = (n) => Math.round(n * 10) / 10;
    return { x: tidy(to[0] + (all && dx / all)), y: tidy(to[1] + (all && dy / all)) };
  }
  // The "on" of this view's pins that have none: null when there's nothing to know, undefined when it couldn't be asked.
  async function firstOn(id) {
    const list = o.pins && o.pins.first && o.pins.get(id);
    if (!list || !list.some((p) => !p.on)) return null;
    try { return (await o.pins.first(id)) || null; } catch (e) { return undefined; }
  }
  // The reader's pins on a view, as they were kept, and the ones from the pictures of its villages, each with that village's
  // spot in `held`. Null when this reader has no pins.
  function kept(view) {
    const own = o.pins && o.pins.get(view.id);
    if (!own) return null;
    return own.concat((view.holds || []).flatMap((h) => (o.pins.get(h.id) || []).map((p) => Object.assign({}, p, { held: h.spot }))));
  }
  const pins = (view) => (kept(view) || []).length;
  /* A village's own picture and the one it's a spot in now share no measure. So its pins keep how they lay to each other,
     around its spot, at a quarter of the size: about as big as the village is in the other picture. */
  function gather(p, v) {
    const spot = v.points.find((s) => s.id === p.held) || { at: [v.size[0] / 2, v.size[1] / 2] };
    return { x: spot.at[0] + ((Number(p.x) || 0) - v.size[0] / 2) / 4, y: spot.at[1] + ((Number(p.y) || 0) - v.size[1] / 2) / 4 };
  }
  const letter = (i) => String.fromCharCode(65 + i % 26) + (i > 25 ? Math.floor(i / 26) : "");

  function dialog() {
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.className = "city-view";
    dlg.setAttribute("aria-labelledby", "city-view-title");
    document.body.appendChild(dlg);
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg || e.target.closest("[data-cv-close]")) dlg.close();
    });
    dlg.addEventListener("cancel", (e) => { if (placing) { e.preventDefault(); placing.stop(); } });   // Esc stops placing a pin first
    dlg.addEventListener("close", () => {   // it comes a moment after the closing: a view asked for since then stays
      if (dlg.open) return;
      if (!fresh) asked++;
      placing = null;
      dlg.textContent = "";
    });
    return dlg;
  }
  const head = (id, sub) => `<header class="city-view__head"><h2 id="city-view-title" tabindex="-1">${esc(title(id))}${sub ? ` <small>${esc(sub)}</small>` : ""}</h2>
      <button type="button" class="city-view__close" data-cv-close aria-label="${esc(o.words.close)}">×</button></header>`;

  // The marks over the picture: a number on each spot, standing on top of it, and a letter at each way out.
  function marks(v, picked) {
    const u = v.size[0] / 640;   // a view of a larger building is drawn smaller, and its marks aren't
    const mark = (p, text, cls) => `<g class="city-view__mark ${cls}${picked === p.id ? " is-picked" : ""}" transform="translate(${p.x} ${p.y}) scale(${u})"><circle r="8"/><text y="3.4">${esc(text)}</text></g>`;
    // A pin is a drop with its tip on the spot.
    const drop = (p) => `<g class="city-view__mark is-pin${picked === p.id ? " is-picked" : ""}" transform="translate(${p.x} ${p.y}) scale(${u})"><path d="M0 0L-6.2 -7.6A8 8 0 1 1 6.2 -7.6Z"/><text y="-9.3">${esc(p.text)}</text></g>`;
    const all = v.marks.concat(numbers && showPins ? v.pins || [] : []).map((p) => ({ p, html: p.pin ? drop(p) : mark(p, p.text, p.way ? "is-way" : "") }));
    all.sort((a, b) => (a.p.id === picked) - (b.p.id === picked));   // the picked one is drawn last, on top
    const area = numbers && v.areas.find((a) => a.id === picked);   // the floor or the room that's picked
    return `<svg viewBox="0 0 ${v.size[0]} ${v.size[1]}">${area ? `<polygon class="city-view__area" points="${area.area.join(" ")}"/>` : ""}${all.map((m) => (numbers || (m.p.id === picked && !m.p.pin) ? m.html : "")).join("")}</svg>`;
  }

  async function open(id, which, from, arrive) {
    const mine = ++asked;
    const d = dialog();
    fresh = !d.open;
    await ready();
    const place = home(id);
    const view = (which && everyView().find((x) => x.id === which)) || views(id)[0] || everyView().find((x) => x.id === id) || views(place)[0];
    const spot = view && view.id === place && place !== id && view.holds.find((h) => h.id === id).spot;   // a village in another place's view
    let v = null, first = null;
    if (view) {
      const file = o.base + view.files.find((f) => f.endsWith(".json"));
      [v, first] = await Promise.all([fetch(file).then((r) => (r.ok ? r.json() : null)).catch(() => null), firstOn(view.id)]);
    }
    if (mine !== asked) return;   // another view was asked for meanwhile, or this one was closed
    if (!d.open) d.showModal();
    fresh = false;
    if (!v || v.format !== 1) { d.innerHTML = head(view ? view.of : id) + `<p class="city-view__note">${esc(o.words.error)}</p>`; return; }
    Object.assign(v, { view, first });
    draw(d, v, arrive, spot);
    d.scrollTop = 0;
    ((from && d.querySelector('[data-cv-view][aria-pressed="true"], [data-cv-views]')) || d.querySelector("h2")).focus({ preventScroll: true });
  }

  // The middle of an outline, for a room's number.
  function middle(area) {
    let all = 0, x = 0, y = 0;
    area.forEach((a, i) => { const b = area[(i + 1) % area.length], w = a[0] * b[1] - b[0] * a[1]; all += w; x += (a[0] + b[0]) * w; y += (a[1] + b[1]) * w; });
    return all ? { x: x / (3 * all), y: y / (3 * all) } : { x: area[0][0], y: area[0][1] };
  }
  const isOutline = (a) => Array.isArray(a) && a.length > 2 && a.every((q) => Number.isFinite(at(q, 0) + at(q, 1)));

  function draw(d, v, arrive, spot) {
    const W = v.size[0], H = v.size[1], u = W / 640;
    const keep = (p) => ({ x: Math.min(W - 9 * u, Math.max(9 * u, p.x)), y: Math.min(H - 9 * u, Math.max(9 * u, p.y)) });
    // A village beside the castle it's named after goes by the name the view gives it ("Bahyum village", not "Bahyum").
    const called = (p) => { const name = (p.ref && o.name(p.ref)) || ""; return (name !== title(v.view.of) && name) || (p.name && o.say(p.name)) || name || o.kind(p.kind); };
    const spots = v.points.map((p, i) => Object.assign({
      id: p.id, text: String(i + 1), guess: p.basis === "proposed", access: p.access, label: called(p)
    }, keep({ x: p.at[0], y: p.at[1] - (p.tall || 0) - 4 * u })));
    const ways = v.exits.map((p, i) => Object.assign({ id: p.id, text: letter(i), way: true, kind: p.kind, leads: p.leads || [] }, keep({ x: p.at[0], y: p.at[1] })));
    // Rooms are numbered after the spots, and floors are only named: their spots carry the numbers.
    const rooms = (v.rooms || []).filter((r) => isOutline(r.area)).map((r, i) => Object.assign({
      id: "room:" + r.id, text: String(spots.length + i + 1), guess: r.basis === "proposed", label: o.say(r.name), access: r.access, area: r.area
    }, keep(middle(r.area))));
    const levels = (v.floors || []).filter((f) => Number.isFinite(f.y + at(f.x, 0) + at(f.x, 1))).sort((a, b) => a.y - b.y);
    const high = Math.min(60, ...levels.slice(1).map((f, i) => f.y - levels[i].y));   // the lowest ceiling, for the top floor too
    const floors = levels.map((f) => ({
      id: "floor:" + f.id, guess: f.basis === "proposed", access: f.access, x: (f.x[0] + f.x[1]) / 2, y: f.y - high / 2, zoom: 1.4,
      label: (f.n > 0 ? o.words.level.replace("{n}", f.n) : o.words.under).replace("{name}", () => o.say(f.name)),
      area: [[f.x[0], f.y - high], [f.x[1], f.y - high], [f.x[1], f.y], [f.x[0], f.y]]
    }));
    // A door at a spot has the spot's mark; any other has a letter of its own, after the ways out.
    const loose = (v.doors || []).filter((p) => !spots.some((s) => s.id === p.point));
    const doors = (v.doors || []).map((p) => {
      const spot = spots.find((s) => s.id === p.point), to = through(v.view, p);
      return Object.assign({ access: p.access, guess: p.basis === "proposed", to }, spot ? { id: spot.id, text: spot.text, spot: true }
        : Object.assign({ id: "door:" + p.id, text: letter(ways.length + loose.indexOf(p)), way: true, door: true }, keep({ x: p.at[0], y: p.at[1] - (p.tall || 0) / 2 })), { door: p.id });
    }).filter((p) => p.to.view);
    v.marks = spots.concat(rooms, ways, doors.filter((p) => !p.spot));
    v.areas = floors.concat(rooms);
    const types = index.types.filter((t) => v.pictures[t.id]);
    const type = types.find((t) => t.id === look) || types.find((t) => t.id === index.default) || types[0];
    const src = encodeURI(o.base + v.pictures[type.id].file);
    const name = title(v.view.of), side = label(v.view);
    const others = views(v.view.of), sub = others.length > 1 || v.view.side !== "above" ? side : "";
    const alt = v.view.side === "above" ? o.words.picture.replace("{place}", name) : name + ", " + side;
    const num = (p) => `<span class="city-view__num">${esc(p.text)}</span>`;
    // Who a spot, a floor, a room or a door is for. What the whole view already says isn't said again.
    const who = (p) => (p.access && p.access !== v.access && o.words.access[p.access]) || "";
    const text = (p) => `<span>${esc(p.label)}${p.guess ? " *" : ""}${who(p) ? ` <small>${esc(who(p))}</small>` : ""}</span>`;
    const listed = (heading, list) => (list.length ? `<h3>${esc(heading)}</h3><ul>${list.map((p) => `<li><button type="button" data-cv-spot="${esc(p.id)}" aria-pressed="false">${p.text ? num(p) : ""}${text(p)}</button></li>`).join("")}</ul>` : "");
    // What a door leads to: the place itself, or one of its other views by name.
    doors.forEach((p) => { const to = p.to.view; p.label = to.side === "above" ? name : OTHER[to.side] ? name + " · " + label(to) : label(to); });
    const general = v.view.file && v.towns && v.towns[v.view.of] && v.towns[v.view.of].general;
    const notes = [v.access && o.words.access[v.access] ? o.words.access[v.access] + "." : "", general ? o.words.general.replace("{name}", () => o.say(general)) + "." : "",
      v.status !== "official" ? o.words.draft : "", spots.concat(rooms, floors, doors).some((p) => p.guess) ? o.words.guess : ""];
    const count = (x) => { const n = numbers && showPins ? pins(x) : 0; return n ? ` (${n})` : ""; };
    const menu = others.length > 4;
    placing = null;
    const mine = () => { const list = kept(v.view); return list && list.map((p) => Object.assign({}, p, p.held ? gather(p, v) : follow(p.on || v.first, p, v))); };   // null: this reader has no pins, so nothing below says a word about them
    const hasPins = !!mine();
    d.innerHTML = head(v.view.of, sub) + `
      <div class="city-view__body">
        <div class="city-view__picture${type.filter === "nearest" ? " is-pixel" : ""}">
          ${menu ? `<p class="city-view__views"><label>${esc(o.words.views)} <select data-cv-views>${others.map((x) => `<option value="${esc(x.id)}"${x.id === v.view.id ? " selected" : ""}>${esc(label(x))}</option>`).join("")}</select></label></p>`
            : others.length > 1 ? `<p class="city-view__views" role="group" aria-label="${esc(o.words.views)}">${others.map((x) => `<button type="button" data-cv-view="${esc(x.id)}" aria-pressed="${x.id === v.view.id}">${esc(label(x))}<span></span></button>`).join("")}</p>` : ""}
          <figure class="map-viewer" data-map-viewer data-src="${esc(src)}" data-full="${esc(src)}" data-ratio="${W / H}" data-max-zoom="5"
            data-label="${esc(alt)}"${o.viewer ? ` data-text="${esc(JSON.stringify(o.viewer))}"` : ""}></figure>
          <p class="city-view__tools"><label><input type="checkbox" data-cv-numbers${numbers ? " checked" : ""}> ${esc(o.words.numbers)}</label>
            ${hasPins ? `<label><input type="checkbox" data-cv-pins${showPins ? " checked" : ""}> ${esc(o.words.showPins)}</label>` : ""}
            ${types.length > 1 ? `<label>${esc(o.words.look)} <select data-cv-look>${types.map((t) => `<option value="${esc(t.id)}"${t === type ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>` : ""}</p>
          <p class="city-view__note">${notes.filter(Boolean).map(esc).join(" ")}</p>
        </div>
        <div class="city-view__lists">
          ${hasPins ? '<section class="city-view__pins" data-cv-mine></section>' : ""}
          ${doors.length ? `<h3>${esc(o.words.doors)}</h3><ul>${doors.map((p, i) => `<li><button type="button" class="city-view__door" data-cv-door="${i}">${num(p)}${text(p)}</button></li>`).join("")}</ul>` : ""}
          ${listed(o.words.floors, floors)}${listed(o.words.rooms, rooms)}${listed(o.words.spots, spots)}
          ${ways.length ? `<h3>${esc(o.words.ways)}</h3><ul>${ways.map((p) => (p.leads.length ? p.leads : [""]).map((to) => {
            const text = `${num(p)}<span>${esc(o.way(p.kind, to && o.name(to)))}</span>`;
            return `<li>${to && has(to) ? `<button type="button" data-city-view="${esc(to)}">${text}</button>` : `<span class="city-view__way">${text}</span>`}</li>`;
          }).join("")).join("")}</ul>` : ""}
        </div>
      </div>`;

    const viewer = window.MapViewer.mount(d.querySelector("[data-map-viewer]"));
    const box = d.querySelector(".map-viewer__box");
    let picked = null;
    const redraw = () => {
      v.pins = (mine() || []).map((p, i) => ({ id: p.id, pin: true, text: String(i + 1), x: inside(p.x, 9, W - 9), y: inside(p.y, 22 * u, H) }));
      viewer.layer(marks(v, picked));
    };
    redraw();
    function pick(id, fromPicture) {
      picked = picked === id ? null : id;
      redraw();
      drawPins();
      d.querySelectorAll("[data-cv-spot]").forEach((b) => {
        const on = b.dataset.cvSpot === picked;
        b.setAttribute("aria-pressed", String(on));
        if (on && fromPicture) b.scrollIntoView({ block: "nearest" });
      });
      d.querySelectorAll("[data-cv-door]").forEach((b) => {
        const on = !!picked && doors[b.dataset.cvDoor].id === picked;
        b.classList.toggle("is-picked", on);
        if (on && fromPicture) b.scrollIntoView({ block: "nearest" });
      });
      const own = d.querySelector(".city-view__pin");
      if (own && fromPicture) own.scrollIntoView({ block: "nearest" });
      const p = v.marks.concat(v.areas, v.pins).find((m) => m.id === picked);
      if (p && !fromPicture) {
        viewer.zoomTo(p.x / W, p.y / H, Math.max(viewer.zoom, p.zoom || 2));
        if (box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: "nearest" });   // on a phone the list is under the picture
      }
    }
    d.querySelectorAll("[data-cv-spot]").forEach((b) => b.addEventListener("click", () => pick(b.dataset.cvSpot)));
    d.querySelectorAll("[data-cv-view]").forEach((b) => b.addEventListener("click", () => { if (b.dataset.cvView !== v.view.id) open(v.view.of, b.dataset.cvView, true); }));
    d.querySelectorAll("[data-cv-views]").forEach((s) => s.addEventListener("change", () => open(v.view.of, s.value, true)));
    d.querySelectorAll("[data-cv-door]").forEach((b) => b.addEventListener("click", () => { const { view, arrive: at } = doors[b.dataset.cvDoor].to; open(view.of, view.id, false, at); }));

    // ---- the reader's own pins
    const words = o.words;
    function drawPins() {
      d.querySelectorAll("[data-cv-view]").forEach((b) => {   // how many pins each view of the place has
        b.querySelector("span").textContent = count(others.find((x) => x.id === b.dataset.cvView));
      });
      d.querySelectorAll("[data-cv-views] option").forEach((x, i) => { x.textContent = label(others[i]) + count(others[i]); });
      const el = d.querySelector("[data-cv-mine]");
      if (!el) return;
      el.hidden = !numbers || !showPins;
      if (el.hidden) { el.textContent = ""; return; }   // not only out of sight: a shown screen has no notes in it
      const list = mine() || [];
      el.innerHTML = `<h3>${esc(words.pins)} <small>${esc(words.pinsOnly)}</small></h3>
        ${list.length ? `<ul>${list.map((p, i) => `<li><button type="button" data-cv-pin="${esc(p.id)}" aria-expanded="${p.id === picked}"><span class="city-view__num is-pin">${i + 1}</span><span data-cv-pin-name dir="auto">${esc(p.name || words.newPin)}</span></button>
          ${p.id === picked ? `<div class="city-view__pin"><label>${esc(words.pinName)}<input type="text" data-cv-field="name" dir="auto" maxlength="80" value="${esc(p.name)}"></label>
            <label>${esc(words.pinText)}<textarea data-cv-field="text" dir="auto" rows="4" maxlength="4000">${esc(p.text)}</textarea></label>
            <p><button type="button" class="city-view__do" data-cv-move>${esc(words.movePin)}</button> <button type="button" class="city-view__do" data-cv-delete>${esc(words.deletePin)}</button></p></div>` : ""}</li>`).join("")}</ul>` : ""}
        <p role="status">${placing ? esc(words.place) : ""}</p>
        <p><button type="button" class="city-view__do" ${placing ? "data-cv-stop" : "data-cv-add"}>${esc(placing ? words.cancel : words.addPin)}</button></p>`;
    }
    function keepPins(change) {
      const before = mine() || [];
      const list = change(before) || before;
      list.forEach((p) => { if (p.held || p.on || v.first !== undefined) p.on = seen(v, p); delete p.held; });   // one whose first picture isn't known yet waits for it
      o.pins.set(v.view.id, list);
      (v.view.holds || []).forEach((h) => { if (o.pins.get(h.id).length) o.pins.set(h.id, []); });   // a village's pins are this view's from now on
    }
    function startPlacing(move) {
      placing = { move, stop() { placing = null; box.classList.remove("is-placing"); drawPins(); const b = d.querySelector("[data-cv-add]"); if (b) b.focus(); } };
      box.classList.add("is-placing");
      drawPins();
      box.focus({ preventScroll: true });
      box.scrollIntoView({ block: "nearest" });
    }
    function putPin(x, y) {
      const at = { x: Math.round(inside(x, 9, W - 9)), y: Math.round(inside(y, 22 * u, H)) };
      const id = placing.move || "pin-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      if (placing.move) keepPins((list) => { Object.assign(list.find((p) => p.id === id) || {}, at, { on: seen(v, at) }); });
      else keepPins((list) => { list.push({ id, x: at.x, y: at.y, name: "", text: "", on: seen(v, at) }); });
      placing = null;
      box.classList.remove("is-placing");
      picked = null;
      pick(id, true);
      const name = d.querySelector('[data-cv-field="name"]');
      if (name) name.focus();
    }
    const own = d.querySelector("[data-cv-mine]");
    if (own) {
      drawPins();
      own.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.cvPin) {
          const id = b.dataset.cvPin;
          pick(id);
          const again = [...own.querySelectorAll("[data-cv-pin]")].find((x) => x.dataset.cvPin === id);
          if (again) again.focus({ preventScroll: true });
        } else if (b.hasAttribute("data-cv-add")) startPlacing("");
        else if (b.hasAttribute("data-cv-stop")) placing.stop();
        else if (b.hasAttribute("data-cv-move")) startPlacing(picked);
        else if (b.hasAttribute("data-cv-delete")) {
          const p = (mine() || []).find((x) => x.id === picked);
          if (p && (p.name || p.text) && !window.confirm(words.confirmDelete)) return;
          keepPins((list) => list.filter((x) => x.id !== picked));
          if (placing) { placing = null; box.classList.remove("is-placing"); }
          pick(picked, true);   // nothing is picked now
          own.querySelector("[data-cv-add]").focus();
        }
      });
      own.addEventListener("input", (e) => {
        const field = e.target.dataset.cvField;
        if (!field) return;
        keepPins((list) => { const p = list.find((x) => x.id === picked); if (p) p[field] = e.target.value; });
        if (field === "name") e.target.closest("li").querySelector("[data-cv-pin-name]").textContent = e.target.value || words.newPin;
      });
      d.querySelector("[data-cv-pins]").addEventListener("change", (e) => { showPins = e.target.checked; hideOrShow(); });
      box.addEventListener("keydown", (e) => {
        if (!placing || e.key !== "Enter" || e.target !== box) return;
        e.preventDefault();
        const r = box.getBoundingClientRect(), at = spotAt(r.left + r.width / 2, r.top + r.height / 2);
        putPin(at.x, at.y);
      });
    }
    function hideOrShow() {
      if (placing) { placing = null; box.classList.remove("is-placing"); }
      if (picked && (!numbers || !showPins) && v.pins.some((p) => p.id === picked)) picked = null;
      redraw();
      drawPins();
      const only = d.querySelector("[data-cv-pins]");
      if (only) only.disabled = !numbers;
    }
    // Where a press is, in the view's own units.
    function spotAt(cx, cy) {
      const r = d.querySelector(".map-viewer__stage").getBoundingClientRect();
      return { x: (cx - r.left) / r.width * W, y: (cy - r.top) / r.height * H };
    }

    // A press on the picture (not a drag) picks the spot or the pin under it, or puts a pin down.
    let down = null;
    box.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
    box.addEventListener("click", (e) => {
      if (e.target.closest(".map-viewer__tools") || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const { x, y } = spotAt(e.clientX, e.clientY);
      if (placing) { putPin(x, y); return; }
      const pins = numbers && showPins ? v.pins.map((p) => ({ id: p.id, x: p.x, y: p.y - 12 })) : [];
      const near = pins.concat(spots, rooms, doors.filter((p) => !p.spot)).map((p) => ({ id: p.id, far: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.far - b.far)[0];
      if (near && near.far <= NEAR * u) pick(near.id, true);
    });
    d.querySelector("[data-cv-numbers]").addEventListener("change", (e) => { numbers = e.target.checked; hideOrShow(); });
    hideOrShow();
    const came = arrive && numbers && doors.find((p) => p.door === arrive);   // through a door: that's where one stands now
    if (came) pick(came.id, true);
    else if (spot && numbers && spots.some((p) => p.id === spot)) pick(spot, true);
    const select = d.querySelector("[data-cv-look]");
    if (select) select.addEventListener("change", () => { look = select.value; draw(d, v); d.querySelector("[data-cv-look]").focus(); });
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-city-view]");
    if (b) { e.preventDefault(); open(b.dataset.cityView, b.dataset.view); }
  });

  window.CityView = {
    setup(options) { const { words, ...rest } = options || {}; Object.assign(o, rest); Object.assign(o.words, words); },
    ready, has, home, views, pins, label, files, open
  };
})();
