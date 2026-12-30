/* Vraki West March site: the search page. It reads every rules and lore page (VW.content) in the reader's language. */
import "./i18n.js";
import "./core.js";
import "./content.js";
import "./app.js";
(function () {
  "use strict";
  const VW = window.VW;
  const { esc } = VW.util;
  const store = VW.store;
  const app = VW.app;
  const { __ } = VW.i18n;

  let index = null, asked = null;
  async function buildIndex() {
    if (index) return index;
    const out = [];
    await Promise.all(VW.content.allPaths().map(async (p) => {
      let md, en;
      try { en = await VW.content.getDoc(p); md = await VW.content.getDocL(p); } catch (e) { return; }
      const meta = VW.content.docs[p];
      const enHeads = md === en ? null : (en.match(/^#{1,4}\s+.*$/gm) || []).map((l) => l.replace(/^#{1,4}\s+/, ""));
      let hk = 0;
      let heading = __(meta.title), slug = "";
      const seen = {};
      let buf = [];
      const flush = () => { if (buf.length) out.push({ path: p, doc: __(meta.title), role: meta.role, heading, slug, text: VW.parse.stripMd(buf.join(" ")).replace(/[#|>]/g, " ").replace(/\s+/g, " ") }); buf = []; };
      md.split("\n").forEach((l) => {
        const h = /^(#{1,4})\s+(.*)$/.exec(l);
        if (h) {
          flush();
          heading = VW.parse.stripMd(h[2]);
          const enHead = enHeads && enHeads[hk] != null ? VW.parse.stripMd(enHeads[hk]) : heading;
          hk++;
          let id = VW.parse.slug(enHead) || "section";
          if (seen[id]) id += "-" + seen[id]++; else seen[id] = 1;
          slug = h[1].length === 1 ? "" : id;
        } else buf.push(l);
      });
      flush();
    }));
    index = out;
    return index;
  }

  async function show(q) {
    const m = document.getElementById("main").querySelector("[data-view]");
    asked = q;
    document.title = __("Search") + " | Vraki West March";
    document.getElementById("q").value = q;
    m.innerHTML = `<div class="page"><h1>${__("Search")}</h1><div class="loading">${__("Searching…")}</div></div>`;
    const idx = await buildIndex();
    if (asked !== q) return;   // another search was typed meanwhile
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const role = store.state.role;
    let hidden = 0;
    const hits = [];
    if (words.length) idx.forEach((e) => {
      const hay = (e.heading + " " + e.text).toLowerCase();
      if (!words.every((w) => hay.includes(w))) return;
      if (e.role === "dm" && role !== "dm") { hidden++; return; }
      let score = 0;
      words.forEach((w) => { if (e.heading.toLowerCase().includes(w)) score += 5; if (e.doc.toLowerCase().includes(w)) score += 2; score += Math.min(3, hay.split(w).length - 1); });
      hits.push({ e, score });
    });
    hits.sort((a, b) => b.score - a.score);
    // Every word at once, in the plain text, so a short word never lands inside the marks or an &amp;.
    const marks = new RegExp("(" + words.slice().sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
    const snippet = (t) => {
      const low = t.toLowerCase();
      const i = Math.max(0, low.indexOf(words[0]) - 70);
      const s = (i > 0 ? "…" : "") + t.slice(i, i + 220) + (t.length > i + 220 ? "…" : "");
      return s.split(marks).map((x, k) => (k % 2 ? "<mark>" + esc(x) + "</mark>" : esc(x))).join("");
    };
    m.innerHTML = `<div class="page search-page"><h1>${__("Search")}</h1>
      ${!words.length ? `<p>${__("Type a word in the search box, like Bagarisa, revival or Sanbi.")}</p>` :
        `<p class="muted">${hits.length ? __.n(hits.length, "{n} result for “{q}”", "{n} results for “{q}”", { q: esc(q) }) : __("Nothing matches “{q}”. Try a shorter word or a different spelling.", { q: esc(q) })}${hidden ? " " + __.n(hidden, "{n} more in DM pages; switch to DM mode to see them.", "{n} more in DM pages; switch to DM mode to see them.") : ""}</p>`}
      <ol class="results">${hits.slice(0, 60).map(({ e }) => `<li><a href="${app.docUrl(e.path, e.slug)}"><span class="r-doc">${esc(e.doc)}</span><span class="r-head">${esc(e.heading)}</span></a><p>${snippet(e.text)}</p></li>`).join("")}</ol></div>`;
  }

  VW.search = show;   // app.js calls it with the words in the address
})();
