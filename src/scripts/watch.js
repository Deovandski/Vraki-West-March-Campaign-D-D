/* The lore site's Time Keeper, the pocket watch that tells the time in half timehunks, on this site (issue #58).
   Not a component of this site: the component (data/time-keeper.js, data/time-keeper.css) and the finished watch
   (data/time-keeper.html, or data/time-keeper.<lang>.html in a translated language) are copied from
   www.husbandoutworld.com by the Pages workflow and never edited here. How the component works: the top of
   https://github.com/Deovandski/HusbandOutWorld/blob/main/site/js/time-keeper.js

   The component allows one watch per page, and the tools draw their page again after a change. So the watch is loaded once
   and moved into the slot each time; a page without one doesn't load it. When the files are missing,
   nothing shows. Where it goes (Deovandski's choice): the Time, Calendar & Units page, the Campaign page's calendar
   and the travel planner. app.js calls VW.watch.place(view) after it draws a tool, and
   src/scripts/entries/doc.js on a rules page.

   On a page:
     <div class="watch-slot" data-watch-slot></div>              the watch sits here, inline
     <button data-time-keeper="Monnalow">Monnalow</button>       opens it on that half timehunk (the component's own hook)
     <button class="btn" data-watch-from="360">Morning…</button> opens it on the half timehunk that begins at that
                                                                  minute of the day (6am); <span data-watch-span> inside
                                                                  gets "Sunnalow to Sunnihigh" (the four in its 6 hours) */
import { fileUrl } from "../lib/pages.js";
import "./i18n.js";
import "./core.js";
(function () {
  "use strict";
  const VW = window.VW;
  const { __ } = VW.i18n;
  const LANGS = ["zh", "ja", "pt", "es", "ar", "ko"];   // the lore site's languages that this site has too
  const FILES = { js: fileUrl("data/time-keeper.js"), css: fileUrl("data/time-keeper.css") };
  let rootP = null;

  function htmlFor(lang) { return fileUrl("data/time-keeper" + (LANGS.includes(lang) ? "." + lang : "") + ".html"); }

  // The watch's element, loaded once into a tag that isn't on any page yet (null when it can't load).
  function load() {
    if (!rootP) {
      rootP = VW.loadOnce("TimeKeeper", FILES.js, FILES.css)
        .then((TK) => {
          const tag = document.createElement("div");
          tag.setAttribute("data-place", "inline");
          return TK.load(tag, htmlFor(VW.i18n.lang)).then(() => tag.querySelector("[data-time-keeper-root]"));
        })
        .catch(() => { rootP = null; return null; });   // a later page tries again
    }
    return rootP;
  }

  // The sixteen half timehunks, in order, as the watch names them (English, and as shown in the page's language).
  function hunks(root) {
    return [...root.querySelectorAll("[data-tk-pick]")].map((b) => ({
      en: b.getAttribute("data-tk-en"),
      name: (b.querySelector(".time-keeper__name") || b).textContent.trim()
    }));
  }

  // The half timehunk that begins at (or holds) a minute of the day.
  function indexAt(root, minute, n) {
    const start = parseInt(root.getAttribute("data-start") || "360", 10);
    return Math.floor((((minute - start) % 1440) + 1440) % 1440 / (1440 / n));
  }

  // Turns each half timehunk's name in a list into a button that opens the watch on it. A name is found as the watch
  // spells it, in English, or as this site's translation spells it (the two sites' glossaries can differ). A spelling
  // shared by two of them (Arabic writes Sunnolow and Sunnulow alike, with the English after it) isn't made a button.
  function wrapNames(el, list) {
    const find = new Map();
    list.forEach((h) => [h.en, h.name, VW.i18n.tx(h.en)].forEach((s) => {
      if (!s) return;
      if (find.has(s) && find.get(s) !== h.en) find.set(s, null); else if (!find.has(s)) find.set(s, h.en);
    }));
    [...find].forEach(([s, en]) => { if (!en) find.delete(s); });
    const re = new RegExp([...find.keys()].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (!walker.currentNode.parentElement.closest("button,a")) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const text = n.nodeValue;
      re.lastIndex = 0;
      if (!re.test(text)) return;
      re.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let last = 0, m;
      while ((m = re.exec(text))) {
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        const b = document.createElement("button");
        b.type = "button";
        b.className = "watch-name";
        b.setAttribute("data-time-keeper", find.get(m[0]));
        b.textContent = m[0];
        frag.appendChild(b);
        last = m.index + m[0].length;
      }
      frag.appendChild(document.createTextNode(text.slice(last)));
      n.replaceWith(frag);
    });
  }

  async function place(view) {
    const slot = view && view.querySelector("[data-watch-slot]");
    if (!slot && !rootP) return;
    const root = await load();
    if (!root) return;
    if (!slot || !slot.isConnected) {
      if (window.TimeKeeper) window.TimeKeeper.close();   // its page is gone
      return;
    }
    slot.appendChild(root);
    const list = hunks(root);
    view.querySelectorAll("[data-watch-names]:not([data-watch-done])").forEach((el) => { wrapNames(el, list); el.setAttribute("data-watch-done", ""); });
    view.querySelectorAll("[data-watch-from]").forEach((b) => {
      const i = indexAt(root, parseInt(b.getAttribute("data-watch-from"), 10), list.length);
      const per = Math.round(360 / (1440 / list.length));   // half timehunks in a 6-hour shift
      b.setAttribute("data-time-keeper", list[i].en);
      const span = b.querySelector("[data-watch-span]");
      if (span) span.textContent = __("{first} to {last}", { first: list[i].name, last: list[(i + per - 1) % list.length].name });
      b.hidden = false;
    });
  }

  VW.watch = { place, load };
})();
