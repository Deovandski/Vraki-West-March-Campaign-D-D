/* ShrugDeo (reusable component): pixel Deo in his yellow robes and crown hat, shrugging, for a page that doesn't exist
   (issue #106). Ported from Deovandski-repo-template (src/components/reusable/ShrugDeo.astro, with pixel-deo/sprite.ts
   and pixel-deo/shrug.ts, from Deovandski/Deovandski#618) to plain JavaScript: render() is sprite.ts's, line for line,
   for the poses the shrug uses (the survival and mitre modes are left out), so it draws the same pixels. A fix to the
   sprite goes to Deovandski/Deovandski first, then here. HusbandOutWorld has the same port in Python (tools/pixel_deo.py).

     VW.shrugDeo("Pixel Deo in his yellow robes and crown hat, shrugging")   // -> '<svg class="shrug-deo" …>…</svg>'
     VW.shrugDeo(label, { robe: "#2f7d3a" })                                   // another outfit colour

   Options: label (for screen readers, role="img"; without one it's decorative and hidden from them), colors (any of
   hat, hatTrim, skin, beard, robe, pattern, hem, boots). One inline SVG of 1-pixel strips: crisp at any size, no image
   file. Styles: site/css/shrug-deo.css (theme with --shrug-width). He drops his arms and shrugs again every few
   seconds; with prefers-reduced-motion he just holds the shrug. Used by the 404 page (404.html) and by app.js for a
   wrong route inside the site, through VW.lostPage (site/js/lost.js). */
(function () {
  "use strict";
  var GW = 40, GH = 54;
  var DEFAULT_COLORS = { hat: "#1c1a1d", hatTrim: "#e2b33c", skin: "#f0c8a8", beard: "#3b2a20", robe: "#f5c518", pattern: "#2f5fbf", hem: "#ffffff", boots: "#f2b705" };
  // shrug.ts: arms down, then shoulders and open palms up with his brows raised.
  var SHRUG = [
    { r: { hand: [5, 10], elbow: [4, 6] }, l: { hand: [-5, 10], elbow: [-4, 6] }, hip: 0, lean: 0, legs: 3 },
    { r: { hand: [9, 0], elbow: [5, 7], palm: true }, l: { hand: [-9, 0], elbow: [-5, 7], palm: true }, hip: 0, lean: 1, legs: 3, shrug: true },
  ];

  function render(pose, c) {
    var g = [];
    for (var r = 0; r < GH; r++) g.push(new Array(GW).fill(null));
    function set(x, y, col) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < GW && y < GH) g[y][x] = col; }
    function rect(x, y, w, h, col) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) set(x + i, y + j, col); }
    function ellipse(cx, cy, rx, ry, col, from, to) {
      if (from === undefined) from = -99;
      if (to === undefined) to = 99;
      for (var y = Math.floor(cy - ry); y <= cy + ry; y++)
        for (var x = Math.floor(cx - rx); x <= cx + rx; x++) {
          if (y < from || y > to) continue;
          if (Math.pow((x - cx) / (rx + 0.4), 2) + Math.pow((y - cy) / (ry + 0.4), 2) <= 1) set(x, y, col);
        }
    }
    function line(x0, y0, x1, y1, w, col) {
      var n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (var i = 0; i <= n; i++) rect(x0 + ((x1 - x0) * i) / n - w / 2, y0 + ((y1 - y0) * i) / n - w / 2, w, w, col);
    }
    var bob = (pose.bob || 0) - (pose.toe ? 2 : 0), cx = 20, hip = pose.hip;
    // Legs and boots.
    var legY = 41 + bob;
    [-1, 1].forEach(function (side) {
      var kicking = pose.kick === side;
      var fx = cx + side * (kicking ? pose.legs + 6 : pose.legs) + hip * 0.5;
      var fy = kicking ? 45 + bob : 49 - (pose.toe ? 2 : 0);
      line(cx + side * 2 + hip, legY, fx, fy, 3, c.robe);
      if (pose.toe && !kicking) rect(fx - 1, fy, 3, 4, c.boots); // on tiptoe: a narrow boot standing up
      else rect(fx - 2, fy, 5, 3, c.boots);
    });
    // Robe: a trapezoid from the shoulders to a hem that swings with the hips, blue pattern, striped hem.
    var top = 24 + bob, bottom = 44 + bob;
    for (var y = top; y <= bottom; y++) {
      var k = (y - top) / (bottom - top), half = 6 + k * 4.5, shift = hip * k;
      for (var x = Math.round(cx - half + shift); x <= Math.round(cx + half + shift); x++) {
        var col = c.robe;
        if (y >= bottom - 2) col = (x + y) % 2 ? c.hem : c.pattern; // striped hem
        else if ((x * 7 + y * 3) % 11 === 0 || (y === top + 6 && Math.abs(x - cx - shift) < 3)) col = c.pattern; // dragon and cloud dots
        set(x, y, col);
      }
    }
    // Arms: wide yellow sleeves with a hand.
    function drawArm(side, arm) {
      var sx = cx + side * 6 + hip * 0.1, sy = top + (pose.shrug ? 0 : 2);
      var hx = sx + arm.hand[0], hy = sy + arm.hand[1];
      if (arm.elbow) {
        var ex = sx + arm.elbow[0], ey = sy + arm.elbow[1];
        line(sx, sy, ex, ey, 4, c.robe);
        // An open palm sits clear of the sleeve, which ends at the wrist.
        line(ex, ey, arm.palm ? hx - side * 2 : hx, arm.palm ? hy + 1 : hy, 3, c.robe);
      } else line(sx, sy, hx, hy, 4, c.robe);
      if (arm.palm) {
        // An open hand, palm up: a flat palm tipped outwards, with the fingers' ends turned up.
        rect(side > 0 ? hx - 1 : hx - 3, hy, 5, 2, c.skin);
        set(hx + side * 3, hy - 1, c.skin);
        set(hx - side, hy - 1, c.skin); // the thumb
      } else rect(hx - 1, hy - 1, 3, 3, c.skin);
      if (arm.point) {
        var dx = Math.sign(arm.hand[0]) || 1, dy = Math.sign(arm.hand[1]) || -1;
        set(hx + dx * 2, hy + dy * 2, c.skin);
        set(hx + dx * 3, hy + dy * 3, c.skin);
      }
      if (arm.thumb) { set(hx, hy - 2, c.skin); set(hx, hy - 3, c.skin); }
    }
    var arms = [[1, pose.r], [-1, pose.l]];
    arms.forEach(function (a) { if (!a[1].front) drawArm(a[0], a[1]); });
    // Big chibi head with the crown hat.
    var hx = cx + pose.lean + hip * 0.2, hy = 14 + bob;
    ellipse(hx, hy, 8, 8, c.skin);
    if (pose.back) {
      ellipse(hx, hy, 8, 8, c.beard, hy - 2, hy + 6); // the back of the head
    } else {
      // Short dark beard around the jaw, a moustache, eyes and brows.
      ellipse(hx, hy + 1, 8, 7, c.beard, hy + 3, hy + 9);
      rect(hx - 2, hy + 3, 5, 1, c.beard);
      var look = pose.look || 0;
      if (pose.grin) { rect(hx - 2, hy + 5, 5, 1, "#b24a3a"); rect(hx - 1, hy + 5, 3, 1, "#ffffff"); }
      else if (pose.shrug) { rect(hx - 2, hy + 5, 3, 1, "#b24a3a"); set(hx + 1, hy + 4, "#b24a3a"); }
      else rect(hx - 1, hy + 5, 3, 1, "#b24a3a");
      rect(hx - 4 + look, hy, 2, 2, "#1b1b1b");
      rect(hx + 3 + look, hy, 2, 2, "#1b1b1b");
      var brow = hy - (pose.shrug ? 3 : 2);
      rect(hx - 5, brow, 3, 1, c.beard);
      rect(hx + 3, brow, 3, 1, c.beard);
    }
    // Crown hat: black with gold trim and studs, a little gold top.
    rect(hx - 7, hy - 10, 15, 5, c.hat);
    rect(hx - 8, hy - 6, 17, 2, c.hatTrim);
    rect(hx - 1, hy - 13, 3, 3, c.hatTrim);
    for (var s = -6; s <= 6; s += 3) set(hx + s, hy - 8, c.hatTrim);
    // Arms marked front go over the face.
    arms.forEach(function (a) { if (a[1].front) drawArm(a[0], a[1]); });
    // Outline.
    var out = g.map(function (row) { return row.slice(); });
    for (var oy = 0; oy < GH; oy++)
      for (var ox = 0; ox < GW; ox++) {
        if (g[oy][ox]) continue;
        if ((g[oy - 1] && g[oy - 1][ox]) || (g[oy + 1] && g[oy + 1][ox]) || g[oy][ox - 1] || g[oy][ox + 1]) out[oy][ox] = "#0d0b10";
      }
    return out;
  }

  // One <path> per colour, a 1-pixel-high strip per run of the same colour: a few KB, and it scales without blurring.
  function paths(grid) {
    var by = new Map();
    grid.forEach(function (row, y) {
      for (var x = 0; x < row.length; ) {
        var c = row[x], end = x + 1;
        while (end < row.length && row[end] === c) end++;
        if (c) by.set(c, (by.get(c) || "") + "M" + x + " " + y + "h" + (end - x) + "v1h" + (x - end) + "z");
        x = end;
      }
    });
    var html = "";
    by.forEach(function (d, fill) { html += '<path fill="' + fill + '" d="' + d + '"/>'; });
    return html;
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); }

  function shrugDeo(label, colors) {
    var c = Object.assign({}, DEFAULT_COLORS, colors || {});
    var a11y = label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"';
    return '<svg class="shrug-deo" viewBox="0 0 ' + GW + " " + GH + '" shape-rendering="crispEdges"' + a11y + ">" +
      '<g class="shrug-deo__down">' + paths(render(SHRUG[0], c)) + '</g><g class="shrug-deo__up">' + paths(render(SHRUG[1], c)) + "</g></svg>";
  }

  var root = typeof window !== "undefined" ? window : globalThis;
  root.VW = root.VW || {};
  root.VW.shrugDeo = shrugDeo;
  root.VW.shrugDeo.render = render;
  root.VW.shrugDeo.SHRUG = SHRUG;
  root.VW.shrugDeo.DEFAULT_COLORS = DEFAULT_COLORS;
})();
