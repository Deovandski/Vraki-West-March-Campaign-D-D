/* The page for an address that doesn't exist (issue #106): pixel Deo shrugging (site/js/shrug-deo.js) and the way
   home. One source for both places it shows:
     - a wrong route inside the site (#/nope): app.js draws VW.lostPage("#/") into <main>;
     - a wrong address (/Vraki-West-March-Campaign-D-D/nope): GitHub serves 404.html at any depth, and it draws
       VW.lostPage(<the site's root>) the same way.
   The words go through __(), so the translations reach them (tools/i18n.js finds them here), in the language and
   theme lang-boot.js picked. */
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  root.VW = root.VW || {};
  root.VW.lostPage = function (home) {
    var I = root.VW.i18n, __ = I ? I.__ : function (s) { return s; };
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); };
    return '<div class="page lost">' + root.VW.shrugDeo(__("Pixel Deo in his yellow robes and crown hat, shrugging")) +
      '<div><p class="lost-code" aria-hidden="true">404</p><h1>' + esc(__("Page not found")) + "</h1>" +
      "<p>" + esc(__("That link doesn't match a page here.")) + "</p>" +
      '<p><a class="btn primary" href="' + esc(home) + '">' + esc(__("Go to the start page")) + "</a></p></div></div>";
  };
})();
