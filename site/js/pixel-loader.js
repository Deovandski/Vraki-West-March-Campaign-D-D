/* PixelLoader: a full-screen "one moment" cover shown while a page finishes loading, so visitors never see the
   half-drawn page. A pixel-art sprite (or a picture, which spins) stands under a speech bubble. Reusable
   component. No libraries.
   Ported from Deovandski/Deovandski's src/components/reusable/PixelLoader.astro (#337); issue #36 here.

   Usage: put it first thing in <body>, with this script straight after it (not deferred, so the sprite is drawn
   before the page first paints):
     <div class="pixel-loader" data-pixel-loader data-label="Loading" data-wait-for="app:ready">
       <p class="pixel-loader__bubble">Please wait a sec</p>
       <script type="application/json" class="pixel-loader__shapes">[{"t":"rect","x":3,"y":4,"w":5,"h":2,"c":"#333"}]</script>
     </div>
     <script src="site/js/pixel-loader.js"></script>          (plus site/css/pixel-loader.css)
     <noscript><style>[data-pixel-loader]{display:none!important}</style></noscript>

   Or a picture instead of the drawing: put an <img class="pixel-loader__image" src="logo.png" alt=""> in the element
   (it's decorative: the label says what's happening). It spins in place; with data-spin="none" it bobs like the
   sprite instead. This site uses the Forway emblem.

   The drawing (the JSON): the same 32 × 32 shapes Deovandski's PixelPet takes, later ones painting over earlier
   ones: ellipse {cx, cy, rx, ry}, rect {x, y, w, h}, poly {pts}, px {pts}, each with a colour "c". It's turned
   into crisp pixels (an SVG of runs, with a black outline), so there's no image file.

   Data attributes:
     data-label      what screen readers hear while it shows (default "Loading")
     data-outline    outline colour, or "none" (default #111)
     data-spin       for a picture: "spin" (default) or "none"
     data-wait-for   also wait for this event on document before lifting (say, your app's first render)
     data-strings    the name of a global object with a "ui" map from English to the reader's language (this site's
                     window.VW_I18N); the bubble and label are looked up in it, so translations reach them at once

   It lifts once the page has loaded its scripts (DOMContentLoaded, plus data-wait-for) and its fonts are in (at
   most 1.5 s of waiting for fonts), two frames later, and never more than 8 s in all. It lifts at once when you
   come back with the Back button, and never shows without JavaScript.
   Accessible: role="status" with the label while it shows, then removed. The sprite bobs, the picture spins and
   the dots blink only without prefers-reduced-motion; nothing flashes.
   Theme it with --loader-bg (the cover), --loader-bubble, --loader-ink, --loader-px (one pixel's size) and
   --loader-font (the bubble's font; monospace by default, which can't join Arabic letters, so give scripts like it
   a proper font). */
(function () {
  "use strict";
  const els = document.querySelectorAll("[data-pixel-loader]:not([data-pixel-loader-ready])");
  els.forEach((el) => {
    el.setAttribute("data-pixel-loader-ready", "");
    const o = el.dataset;
    const strings = (o.strings && window[o.strings] && window[o.strings].ui) || {};
    const tr = (s) => (s && strings[s]) || s;
    el.setAttribute("role", "status");
    el.setAttribute("aria-label", tr(o.label || "Loading"));

    // The bubble, with three blinking dots.
    const bubble = el.querySelector(".pixel-loader__bubble") || el.insertBefore(document.createElement("p"), el.firstChild);
    bubble.className = "pixel-loader__bubble";
    bubble.textContent = tr(bubble.textContent.trim());
    const dots = document.createElement("span");
    dots.className = "pixel-loader__dots";
    dots.setAttribute("aria-hidden", "true");
    dots.innerHTML = "<i>.</i><i>.</i><i>.</i>";
    bubble.appendChild(dots);

    const stage = document.createElement("div");
    stage.className = "pixel-loader__stage";
    stage.appendChild(bubble);
    const img = el.querySelector(".pixel-loader__image");
    if (img) {
      // A picture (say, a logo): decorative, spinning unless data-spin="none".
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      img.setAttribute("data-no-zoom", "");
      img.classList.toggle("pixel-loader__image--spin", o.spin !== "none");
      stage.appendChild(img);
      stage.insertAdjacentHTML("beforeend", '<span class="pixel-loader__shadow" aria-hidden="true"></span>');
    }
    // The sprite: rasterize the shapes on a 32 × 32 grid (the same way as PixelPet), outline it, crop it.
    let shapes = [];
    const json = el.querySelector(".pixel-loader__shapes");
    if (img) shapes = [];
    if (!img) try { shapes = JSON.parse((json && json.textContent) || o.shapes || "[]"); } catch (e) { shapes = []; }
    const g = Array.from({ length: 32 }, () => Array(32).fill(null));
    const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < 32 && y < 32) g[y][x] = c; };
    const inPoly = (x, y, pts) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
    for (const s of shapes) {
      if (s.t === "rect") for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) set(x, y, s.c);
      if (s.t === "px") for (const [x, y] of s.pts) set(x, y, s.c);
      if (s.t === "ellipse") for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (((x - s.cx) / (s.rx + 0.5)) ** 2 + ((y - s.cy) / (s.ry + 0.5)) ** 2 <= 1) set(x, y, s.c);
      if (s.t === "poly") for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (inPoly(x + 0.5, y + 0.5, s.pts)) set(x, y, s.c);
    }
    const outline = o.outline || "#111";
    const grid = g.map((row) => row.slice());
    if (outline !== "none") {
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        if (g[y][x]) continue;
        if ([g[y - 1] && g[y - 1][x], g[y + 1] && g[y + 1][x], g[y][x - 1], g[y][x + 1]].some(Boolean)) grid[y][x] = outline;
      }
    }
    // One <rect> per run of same-coloured pixels in a row.
    let rects = "", minX = 32, maxX = 0, minY = 32, maxY = 0;
    grid.forEach((row, y) => {
      for (let x = 0; x < 32;) {
        const c = row[x];
        if (!c) { x++; continue; }
        let w = 1;
        while (row[x + w] === c) w++;
        rects += `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${String(c).replace(/[^#\w(),.% -]/g, "")}"/>`;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x + w); minY = Math.min(minY, y); maxY = Math.max(maxY, y + 1);
        x += w;
      }
    });
    const vw = Math.max(1, maxX - minX), vh = Math.max(1, maxY - minY);
    if (!img) stage.insertAdjacentHTML("beforeend", `<svg class="pixel-loader__sprite" viewBox="${minX} ${minY} ${vw} ${vh}" width="${vw}" height="${vh}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg><span class="pixel-loader__shadow" aria-hidden="true"></span>`);
    if (json) json.remove();
    el.appendChild(stage);

    // When to lift.
    let done = false;
    const lift = () => {
      if (done) return;
      done = true;
      el.classList.add("is-done");
      el.removeAttribute("role");
      setTimeout(() => el.remove(), 400);
    };
    const waits = [new Promise((r) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", r, { once: true }) : r()))];
    if (o.waitFor) waits.push(new Promise((r) => document.addEventListener(o.waitFor, r, { once: true })));
    Promise.all(waits).then(() => {
      const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      return Promise.race([fonts, new Promise((r) => setTimeout(r, 1500))]);
    }).then(() => {
      // Two frames: the page's own scripts have laid it out and it has painted once.
      requestAnimationFrame(() => requestAnimationFrame(lift));
    });
    setTimeout(lift, 8000);
    // Coming back with the Back button: nothing to wait for.
    window.addEventListener("pageshow", (e) => { if (e.persisted) lift(); });
  });
})();
