/* CityView: a city, kingdom or village seen from above, in a dialog: its picture (zoom and pan), its spots numbered on
   the picture and named in a list, and its ways out, which open the next place's view. Reusable component.
   It needs MapViewer (map-viewer.js and .css) for the picture. No other libraries.

   The views are data, copied from the lore site by tools/city-views.js (made in Vraki Atlas; the format is in its
   views/README.md). When they aren't there, CityView.ready() answers null and has() is always false.

   Usage:
     <link rel="stylesheet" href="site/css/city-view.css">
     <script src="site/js/map-viewer.js"></script> <script src="site/js/city-view.js"></script>
     <button data-city-view="forway">See Forway</button>      any element with data-city-view opens that place

   Script API (window.CityView):
     .setup(options)   once, before the first view opens (every option can be left out):
        base     the folder with index.json (default "data/city-views/")
        name     (id) => the name of a place or a landmark; "" when it has none
        kind     (kind) => the word for a kind of spot ("market"), for spots with no name
        way      (kind, place) => what a way out is called ("Road to Sanbi"); place is "" when it leads nowhere named
        words    { spots, ways, numbers, picture, draft, guess, close, error, look } (English when left out)
        viewer   MapViewer's own words (its data-text), as an object
     .ready()          a promise of the index ({ default, types, views: [{ id, files }], bytes }), or null
     .has(id)          is there a view of this place? (false until ready() is done)
     .files()          every file's address, to save them all for offline use
     .open(id)         opens it

   Pressing a spot in the list finds it on the picture, and the other way round. "Show the numbers" takes them off, for
   showing the picture at the table. Each background type a place has (pixel art first) can be picked when there are two.

   Accessible: a modal dialog with a heading; the lists are buttons and carry everything the picture shows; Esc or ×
   closes. It moves only through MapViewer, which respects prefers-reduced-motion. It saves and sends nothing.
   Theme with --city-view-bg, --city-view-ink, --city-view-muted, --city-view-line, --city-view-accent,
   --city-view-accent-ink, --city-view-radius. */
(function () {
  "use strict";
  const o = {
    base: "data/city-views/", name: (id) => id, kind: (k) => k.replace(/-/g, " "), way: (k, place) => (place ? k + " to " + place : k), viewer: null,
    words: {
      spots: "Spots", ways: "Ways out", numbers: "Show the numbers", picture: "{place}, seen from above", look: "Picture",
      draft: "A draft: the author hasn’t approved this layout yet.", guess: "Spots marked * were placed by guess.",
      close: "Close", error: "This view couldn’t load. Try again with a connection."
    }
  };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const NEAR = 16;   // how close to a mark a press on the picture has to be, in the view's own units
  let indexP = null, index = null, dlg = null, asked = 0, numbers = true, look = "";

  function ready() {
    if (!indexP) {
      indexP = fetch(o.base + "index.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => (index = d && d.format === 1 && Array.isArray(d.views) && Array.isArray(d.types) ? d : null))
        .catch(() => { indexP = null; return null; });   // no signal: the next page asks again
    }
    return indexP;
  }
  const has = (id) => !!index && index.views.some((v) => v.id === id);
  const files = () => (index ? index.views.flatMap((v) => v.files.map((f) => o.base + f)) : []);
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
    dlg.addEventListener("close", () => { asked++; dlg.textContent = ""; });
    return dlg;
  }
  const head = (id, sub) => `<header class="city-view__head"><h2 id="city-view-title" tabindex="-1">${esc(o.name(id) || id)}${sub ? ` <small>${esc(sub)}</small>` : ""}</h2>
      <button type="button" class="city-view__close" data-cv-close aria-label="${esc(o.words.close)}">×</button></header>`;

  // The marks over the picture: a number on each spot, standing on top of it, and a letter at each way out.
  function marks(v, picked) {
    const mark = (p, text, cls) => `<g class="city-view__mark ${cls}${picked === p.id ? " is-picked" : ""}"><circle cx="${p.x}" cy="${p.y}" r="8"/><text x="${p.x}" y="${p.y + 3.4}">${esc(text)}</text></g>`;
    const all = v.marks.map((p) => ({ p, html: mark(p, p.text, p.way ? "is-way" : "") }));
    all.sort((a, b) => (a.p.id === picked) - (b.p.id === picked));   // the picked one is drawn last, on top
    return `<svg viewBox="0 0 ${v.size[0]} ${v.size[1]}">${all.map((m) => (numbers || m.p.id === picked ? m.html : "")).join("")}</svg>`;
  }

  async function open(id) {
    const mine = ++asked;
    const d = dialog();
    await ready();
    let v = null;
    if (has(id)) v = await fetch(o.base + id + ".json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (mine !== asked) return;   // another view was asked for meanwhile, or this one was closed
    if (!d.open) d.showModal();
    if (!v || v.format !== 1) { d.innerHTML = head(id) + `<p class="city-view__note">${esc(o.words.error)}</p>`; return; }
    draw(d, v);
    d.scrollTop = 0;
    d.querySelector("h2").focus({ preventScroll: true });
  }

  function draw(d, v) {
    const W = v.size[0], H = v.size[1];
    const keep = (p) => ({ x: Math.min(W - 9, Math.max(9, p.x)), y: Math.min(H - 9, Math.max(9, p.y)) });
    const spots = v.points.map((p, i) => Object.assign({
      id: p.id, text: String(i + 1), guess: p.basis === "proposed", label: (p.ref && o.name(p.ref)) || p.name || o.kind(p.kind)
    }, keep({ x: p.at[0], y: p.at[1] - (p.tall || 0) - 4 })));
    const ways = v.exits.map((p, i) => Object.assign({ id: p.id, text: letter(i), way: true, kind: p.kind, leads: p.leads || [] }, keep({ x: p.at[0], y: p.at[1] })));
    v.marks = spots.concat(ways);
    const types = index.types.filter((t) => v.pictures[t.id]);
    const type = types.find((t) => t.id === look) || types.find((t) => t.id === index.default) || types[0];
    const src = encodeURI(o.base + v.pictures[type.id].file);
    const name = o.name(v.id) || v.id;
    const num = (p) => `<span class="city-view__num">${esc(p.text)}</span>`;
    d.innerHTML = head(v.id) + `
      <div class="city-view__body">
        <div class="city-view__picture${type.filter === "nearest" ? " is-pixel" : ""}">
          <figure class="map-viewer" data-map-viewer data-src="${esc(src)}" data-full="${esc(src)}" data-ratio="${W / H}" data-max-zoom="5"
            data-label="${esc(o.words.picture.replace("{place}", name))}"${o.viewer ? ` data-text="${esc(JSON.stringify(o.viewer))}"` : ""}></figure>
          <p class="city-view__tools"><label><input type="checkbox" data-cv-numbers${numbers ? " checked" : ""}> ${esc(o.words.numbers)}</label>
            ${types.length > 1 ? `<label>${esc(o.words.look)} <select data-cv-look>${types.map((t) => `<option value="${esc(t.id)}"${t === type ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>` : ""}</p>
          <p class="city-view__note">${[v.status !== "official" ? o.words.draft : "", spots.some((p) => p.guess) ? o.words.guess : ""].filter(Boolean).map(esc).join(" ")}</p>
        </div>
        <div class="city-view__lists">
          ${spots.length ? `<h3>${esc(o.words.spots)}</h3><ul>${spots.map((p) => `<li><button type="button" data-cv-spot="${esc(p.id)}" aria-pressed="false">${num(p)}<span>${esc(p.label)}${p.guess ? " *" : ""}</span></button></li>`).join("")}</ul>` : ""}
          ${ways.length ? `<h3>${esc(o.words.ways)}</h3><ul>${ways.map((p) => (p.leads.length ? p.leads : [""]).map((to) => {
            const text = `${num(p)}<span>${esc(o.way(p.kind, to && o.name(to)))}</span>`;
            return `<li>${to && has(to) ? `<button type="button" data-city-view="${esc(to)}">${text}</button>` : `<span class="city-view__way">${text}</span>`}</li>`;
          }).join("")).join("")}</ul>` : ""}
        </div>
      </div>`;

    const viewer = window.MapViewer.mount(d.querySelector("[data-map-viewer]"));
    const box = d.querySelector(".map-viewer__box");
    let picked = null;
    viewer.layer(marks(v, picked));
    function pick(id, fromPicture) {
      picked = picked === id ? null : id;
      viewer.layer(marks(v, picked));
      d.querySelectorAll("[data-cv-spot]").forEach((b) => {
        const on = b.dataset.cvSpot === picked;
        b.setAttribute("aria-pressed", String(on));
        if (on && fromPicture) b.scrollIntoView({ block: "nearest" });
      });
      const p = v.marks.find((m) => m.id === picked);
      if (p && !fromPicture) {
        viewer.zoomTo(p.x / W, p.y / H, Math.max(viewer.zoom, 2));
        if (box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: "nearest" });   // on a phone the list is under the picture
      }
    }
    d.querySelectorAll("[data-cv-spot]").forEach((b) => b.addEventListener("click", () => pick(b.dataset.cvSpot)));
    // A press on the picture (not a drag) picks the spot under it.
    let down = null;
    box.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
    box.addEventListener("click", (e) => {
      if (e.target.closest(".map-viewer__tools") || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const r = d.querySelector(".map-viewer__stage").getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
      const near = spots.map((p) => ({ id: p.id, far: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.far - b.far)[0];
      if (near && near.far <= NEAR) pick(near.id, true);
    });
    d.querySelector("[data-cv-numbers]").addEventListener("change", (e) => { numbers = e.target.checked; viewer.layer(marks(v, picked)); });
    const select = d.querySelector("[data-cv-look]");
    if (select) select.addEventListener("change", () => { look = select.value; draw(d, v); d.querySelector("[data-cv-look]").focus(); });
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-city-view]");
    if (b) { e.preventDefault(); open(b.dataset.cityView); }
  });

  window.CityView = {
    setup(options) { const { words, ...rest } = options || {}; Object.assign(o, rest); Object.assign(o.words, words); },
    ready, has, files, open
  };
})();
