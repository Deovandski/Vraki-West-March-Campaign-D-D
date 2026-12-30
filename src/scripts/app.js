/* Vraki West March site: what every page has around its text: the menus, the dice tray, the save and settings menus, the
   player and DM switch, the language, and the frame the tools draw in (VW.app). The pages themselves are written by the
   build (src/pages/); the parts for one kind of page are in src/scripts/entries/.

   A tool registers itself with VW.app.register(id, { render(el, params), onAction, onInput, onBind, onSubmit }), and its
   name and heading come from `tools` in src/lib/pages.js. The page says which tool it shows with <main data-tool="id">.
   render() draws into the element it gets; a press on [data-action] and typing in [data-bind] reach the tool from here. */
import { BASE, tools, docUrl, toolUrl, pageUrl, fileUrl, fromHash } from "../lib/pages.js";
import "./i18n.js";
import "./core.js";
import "./side-drawer.js";
import "./photo-viewer.js";
import "./auto-link.js";
import "./lang-picker.js";
import "./units.js";
import "./install-app.js";
import "./share-page.js";
import "./pwa.js";
(function () {
  "use strict";
  const VW = window.VW;
  const { esc } = VW.util;
  const store = VW.store;
  const I18N = VW.i18n;
  const { __ } = I18N;

  const main = () => document.getElementById("main");
  const routes = {};     // the tools on this page, registered by tools.js, travel.js, dm.js, start.js and map.js
  let current = null;    // { route, params } of the tool that's showing
  // A tool draws into an element of its own, so a slow drawing that finishes after a newer one writes into an element
  // that's no longer shown.
  let view = null;

  /* ================= addresses ================= */
  const lang = I18N.lang;
  const url = {
    docUrl: (path, heading) => docUrl(path, lang, heading),
    toolUrl: (id) => toolUrl(id, lang),
    searchUrl: (q) => pageUrl("search", lang) + "?q=" + encodeURIComponent(q)
  };
  const lede = (id) => __(tools[id].lede);

  // Opens an address of the site. Another step of the same tool, or another search, changes in place.
  function go(address) {
    const to = new URL(address, location.href);
    if (to.origin === location.origin && to.pathname === location.pathname && (current || VW.search)) {
      if (to.href !== location.href) history.pushState(null, "", to.href);
      closeNav();
      render();
    } else { store.flush(); location.href = to.href; }
  }
  function onLink(ev) {
    if (ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    const a = ev.target.closest("a[href]");
    if (!a || a.target || a.hasAttribute("download") || (!current && !VW.search)) return;
    const to = new URL(a.href);
    if (to.origin !== location.origin || to.pathname !== location.pathname || to.hash) return;
    ev.preventDefault();
    go(to.href);
  }

  /* ================= the tool on this page ================= */
  async function render(keepScroll) {
    const params = new URLSearchParams(location.search);
    if (VW.search) return VW.search(params.get("q") || "");
    const id = main() && main().dataset.tool, route = id && routes[id];
    if (!route || (tools[id].role === "dm" && store.state.role !== "dm")) { current = null; return; }
    const y = window.scrollY, first = !view;
    const m = document.createElement("div");
    const box = main().querySelector("[data-view]");
    current = { route, params };
    if (first) m.innerHTML = box.innerHTML;   // the heading the build wrote stays until the tool is drawn
    view = m;
    box.replaceChildren(m);
    await route.render(m, params);
    if (m !== view) return;   // drawn again while this one loaded
    if (VW.watch) VW.watch.place(m);   // the Time Keeper, on a page with a slot for it (#58)
    if (keepScroll) window.scrollTo(0, y); else if (!first) window.scrollTo(0, 0);
  }

  // Draws the tool again, keeping focus and scroll (used after button clicks).
  async function rerender() {
    if (!current) return;
    const a = document.activeElement;
    const focusId = a && (a.id || a.getAttribute("data-focus"));
    const sel = a && "selectionStart" in a ? [a.selectionStart, a.selectionEnd] : null;
    const y = window.scrollY;
    const m = view;
    await current.route.render(m, current.params);
    if (m !== view) return;
    if (VW.watch) VW.watch.place(m);
    window.scrollTo(0, y);
    if (focusId) {
      const el = document.getElementById(focusId) || main().querySelector('[data-focus="' + CSS.escape(focusId) + '"]');
      if (el) { el.focus({ preventScroll: true }); if (sel && "setSelectionRange" in el) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) {} }
    }
  }

  /* ================= player or DM ================= */
  // Every page has both versions of what differs (data-only="dm" and "player"), and the stylesheet shows the one that
  // <html data-role> says. The page's head sets it before anything is drawn (src/components/HeadScript.astro).
  function showRole() {
    const role = store.state.role;
    window.vwRole(role);
    document.querySelectorAll('.role-switch [data-action="role"]').forEach((b) => b.setAttribute("aria-checked", String(b.dataset.role === role)));
  }
  function setRole(role) {
    store.state.role = role === "dm" ? "dm" : "player";
    store.save(true);
    showRole();
    render(true);
  }

  // The side menu is a drawer on phones (src/scripts/side-drawer.js): it opens from the ☰ button, and closes itself on
  // Esc, a press outside it or following a link.
  const closeNav = () => { const n = document.getElementById("sidenav"); if (window.SideDrawer && n) window.SideDrawer.close(n, { focus: false }); };

  /* ================= dice tray ================= */
  function openTray(open) {
    const tray = document.getElementById("dice-tray");
    tray.hidden = !open;
    document.querySelector('[data-action="dice-open"]').setAttribute("aria-expanded", String(open));
    if (open) setTimeout(() => document.getElementById("dice-expr").focus(), 30);
  }

  function rollAndShow(expr, label) {
    const advEl = document.querySelector('.dice-form input[name="adv"]:checked');
    const adv = advEl ? advEl.value : "";
    let e = String(expr).trim();
    if (adv && /^(1)?d20\b/i.test(e)) e = e.replace(/^(1)?d20/i, adv === "adv" ? "2d20kh1" : "2d20kl1");
    let res;
    try { res = VW.dice.roll(e); }
    catch (err) { document.getElementById("dice-result").innerHTML = `<p class="err">${esc(err.message)}</p>`; return null; }
    const out = document.getElementById("dice-result");
    out.innerHTML = `<div class="big-roll"><span class="total">${res.total}</span><span class="expr">${esc(label || e)}</span></div><p class="detail">${esc(VW.dice.describe(res))}</p>`;
    const log = store.state.diceLog;
    log.unshift({ t: Date.now(), expr: label || e, total: res.total, detail: VW.dice.describe(res) });
    log.length = Math.min(log.length, 40);
    store.save();
    renderLog();
    return res;
  }

  function renderLog() {
    document.getElementById("dice-log").innerHTML = store.state.diceLog.map((r) =>
      `<li><span class="l-total">${r.total}</span><span class="l-expr">${esc(r.expr)}</span><span class="l-detail">${esc(r.detail)}</span></li>`).join("");
  }

  /* ================= save menu and settings menu ================= */
  function toggleMenu(id, action, open) {
    const menu = document.getElementById(id);
    const btn = document.querySelector('.topbar [data-action="' + action + '"]');
    if (!menu) return;
    const show = open != null ? open : menu.hidden;
    menu.hidden = !show;
    if (btn) btn.setAttribute("aria-expanded", String(show));
  }
  function dataMenu(open) { if (open) settingsMenu(false); toggleMenu("data-menu", "data-menu", open); }
  function settingsMenu(open) {
    if (open !== false) toggleMenu("data-menu", "data-menu", false);
    toggleMenu("settings-menu", "settings", open);
    const m = document.getElementById("settings-menu");
    if (m && !m.hidden) { markTheme(); const b = m.querySelector('.lang-picker__opt[aria-checked="true"]'); if (b) b.focus(); }
  }
  const currentTheme = () => document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  function setTheme(next) {
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("vraki-west-march:theme", next); } catch (e) {}
    markTheme();
  }
  function markTheme() {
    document.querySelectorAll('[data-action="theme-set"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.theme === currentTheme())));
  }

  /* ================= language ================= */
  // The words are in the page already; this sets up what the browser adds: the language list, the distances and
  // the offline worker.
  function setupLanguage() {
    const langs = (window.VW_LANGS || [{ code: "en", name: "English" }]).filter((l) => l.code === "en" || l.coverage > 0);
    document.querySelectorAll("[data-lang-picker]").forEach((el) => {
      el.dataset.languages = JSON.stringify(langs);
      window.LanguagePicker.mount(el);
      el.addEventListener("langpick", (ev) => { ev.preventDefault(); switchLanguage(ev.detail.code); });
    });
    setupUnits();
    if (!import.meta.env.DEV) window.PWA.start({ sw: fileUrl("sw.js"), scope: BASE });
    window.PWA.words({
      offline: __("You're offline. Showing what's saved on this device."), ready: __("Ready to use offline on this device."),
      saving: __("Saving…"), saved: __("Saved for offline use"), partial: __("Saved {saved} of {total}. Try again online for the rest.")
    });
  }
  // Distances: feet and miles as written, or meters and kilometers (src/scripts/units.js). English starts in feet;
  // a language whose i18n/<lang>/meta.json says "units": "metric" starts in meters. The Settings menu switches.
  function setupUnits() {
    if (!window.Units) return;
    const key = "vraki-west-march:units";
    const units = window.Units.preferred(key, I18N.meta.units === "metric" ? "metric" : "imperial");
    document.querySelectorAll("[data-unit-picker]").forEach((el) => { el.dataset.value = units; window.Units.mount(el); });
    window.Units.watch(document.body, { lang: I18N.lang, locale: I18N.locale, units });
  }
  // The same page in another language. The choice is kept, so the next visit opens in it.
  function switchLanguage(code) {
    try { localStorage.setItem("vraki-west-march:lang", code); } catch (e) {}
    const here = location.pathname.slice(BASE.length).replace(/^(?:zh|ja|pt|es|ar|ko)\//, "");
    store.flush();
    location.href = BASE + (code === "en" ? "" : code + "/") + here + location.search + location.hash;
  }

  function showSaved() {
    const el = document.getElementById("save-status");
    if (!store.storageOk) { el.textContent = __("Not saving: this browser blocks storage. Download a save file to keep your work."); el.className = "save-status warn"; return; }
    const t = store.state.savedAt ? new Date(store.state.savedAt) : null;
    el.textContent = t ? __("Saved {time}", { time: t.toLocaleTimeString(I18N.locale, { hour: "numeric", minute: "2-digit" }) }) : "";
    el.className = "save-status";
  }

  /* ================= events ================= */
  function onClick(ev) {
    let el = ev.target.closest("[data-action]");
    // Fields and forms act on change/input/submit, not on click. Treating a click on an open
    // dropdown as an action re-drew the page and closed the dropdown.
    if (el && /^(SELECT|INPUT|TEXTAREA|FORM|OPTION)$/.test(el.tagName)) el = null;
    if (!el) {
      if (!ev.target.closest("#data-menu,[data-action='data-menu']")) dataMenu(false);
      if (!ev.target.closest("#settings-menu,[data-action='settings']")) settingsMenu(false);
      return;
    }
    if (!el.closest("#settings-menu") && el.dataset.action !== "settings") settingsMenu(false);
    const a = el.dataset.action;
    switch (a) {
      case "role": {
        ev.preventDefault();
        setRole(el.dataset.role);
        if (el.dataset.then) go(el.dataset.then);
        return;
      }
      case "theme-set": setTheme(el.dataset.theme); return;
      case "settings": closeNav(); settingsMenu(); return;
      case "settings-close": settingsMenu(false); document.querySelector('.topbar [data-action="settings"]').focus(); return;
      case "lang-en": switchLanguage("en"); return;
      case "dice-open": openTray(document.getElementById("dice-tray").hidden); return;
      case "dice-close": openTray(false); return;
      case "dice-clear": store.state.diceLog = []; store.save(); renderLog(); return;
      case "roll": {
        ev.preventDefault();
        openTray(true);
        rollAndShow(el.dataset.expr, el.dataset.label);
        return;
      }
      case "data-menu": dataMenu(); return;
      case "export-unreadable": store.exportUnreadable(); dataMenu(false); return;
      case "export": store.exportFile(); VW.toast(__("Save file downloaded.")); dataMenu(false); return;
      case "reset": {
        if (!confirm(__("Start over? This clears trips, the party, campaign tracking and characters saved in this browser. Download a save file first if you want a backup."))) return;
        store.reset(); dataMenu(false); showRole(); renderLog(); render(); VW.toast(__("Started over.")); return;
      }
      case "import": return; // handled on change
    }
    if (current && current.route.onAction) current.route.onAction(a, el, ev);
  }

  function onInput(ev) {
    const el = ev.target;
    if (el.dataset.bind) {
      let v = el.type === "checkbox" ? el.checked : el.value;
      if (el.type === "number" || el.dataset.type === "number") v = el.value === "" ? "" : VW.util.num(el.value);
      store.setPath(el.dataset.bind, v);
      const date = /^(.+)\.(?:day|month)$/.exec(el.dataset.bind);
      if (date && ev.type === "change") VW.calendar.fit(store.getPath(date[1]));   // Asa has no 110th
      store.save();
      if (current && current.route.onBind) current.route.onBind(el, ev);
      if (el.dataset.rerender != null && ev.type === "change") rerender();
    } else if (current && current.route.onInput) {
      // Selects and checkboxes report on "change"; text fields report as you type.
      const picks = el.tagName === "SELECT" || el.type === "checkbox" || el.type === "radio";
      if ((ev.type === "change") === picks) current.route.onInput(el, ev);
    }
  }

  function onSubmit(ev) {
    const f = ev.target;
    const a = f.dataset.action;
    if (a === "search") {
      ev.preventDefault();
      const q = document.getElementById("q").value.trim();
      go(url.searchUrl(q));
      return;
    }
    if (a === "roll-form") {
      ev.preventDefault();
      rollAndShow(document.getElementById("dice-expr").value);
      return;
    }
    if (current && current.route.onSubmit) current.route.onSubmit(a, f, ev);
  }

  async function onChange(ev) {
    const el = ev.target;
    if (el.dataset.action === "import" && el.files && el.files[0]) {
      const text = await el.files[0].text();
      el.value = "";
      try {
        if (!confirm(__("Load this save file? It replaces what's saved in this browser now."))) return;
        store.importText(text);
        dataMenu(false);
        showRole();
        renderLog();
        render();
        VW.toast(__("Save file loaded."));
      } catch (err) { VW.toast(err.message, "error"); }
      return;
    }
    onInput(ev);
  }

  // Keeps --top-h equal to the top bar's real height (it wraps to two rows on phones),
  // so the menu, the dice tray and sticky panels start right below it.
  function trackTopBar() {
    const bar = document.querySelector(".topbar");
    const set = () => document.documentElement.style.setProperty("--top-h", bar.offsetHeight + "px");
    set();
    if (window.ResizeObserver) new ResizeObserver(set).observe(bar);
    else window.addEventListener("resize", set);
  }

  // Offline: the worker saves the pages of the language in use (site/offline.json lists them, sw.js saves the English
  // ones by itself), its words and the map's, once it's in control. src/scripts/pwa.js asks it.
  function saveLanguageOffline() {
    if (lang === "en") return;
    const files = ["site/i18n/" + lang + ".js", "site/i18n/" + lang + ".docs.js", "data/map-words." + lang + ".json", "data/vraki/map/words.json"].map(fileUrl);
    const save = () => fetch(fileUrl("site/offline.json")).then((r) => r.json()).then((d) => window.PWA.save([...files, ...(d.pages[lang] || [])])).catch(() => {});
    if (navigator.serviceWorker && navigator.serviceWorker.controller) window.addEventListener("load", save, { once: true });
    else window.addEventListener("pwa:ready", save, { once: true });
  }

  function start() {
    // An old link to a page ("…/#/t/map"): that page has an address of its own now. The cover stays up until it opens.
    const moved = fromHash(location.hash, lang);
    if (moved) { location.replace(moved); return; }
    saveLanguageOffline();
    setupLanguage();
    trackTopBar();
    store.load();
    store.onSave(showSaved);
    showRole();
    renderLog();
    showSaved();
    if (store.unreadable) {
      document.querySelector('[data-action="export-unreadable"]').hidden = false;
      VW.toast(__("What this browser had saved couldn't be read, so the site starts empty. The save menu can download the old data."), "error");
    }
    document.addEventListener("click", onClick);
    document.addEventListener("click", onLink);
    document.addEventListener("input", onInput);
    document.addEventListener("change", onChange);
    document.addEventListener("submit", onSubmit);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { openTray(false); dataMenu(false); settingsMenu(false); } // the side menu closes itself
      if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); document.getElementById("q").focus(); }
    });
    window.addEventListener("popstate", () => render());
    // An old link pressed inside the site ("#/t/map") goes to the page's own address.
    window.addEventListener("hashchange", () => { const to = fromHash(location.hash, lang); if (to) location.replace(to); });
    // Another page of the site may have changed what's saved: when this one comes back with the Back button, or from
    // another tab, it reads the save again, so it never writes an old copy over a newer one.
    const again = () => { store.load(); showRole(); renderLog(); showSaved(); if (current) rerender(); else render(true); };
    window.addEventListener("pageshow", (e) => { if (e.persisted) again(); });
    window.addEventListener("storage", (e) => { if (e.key === store.KEY) again(); });
    // The loading cover (src/scripts/pixel-loader.js) lifts once the tool is drawn.
    render().catch((e) => { console.error(e); }).then(() => document.dispatchEvent(new Event("app:ready")));
  }

  VW.app = { start, render, rerender, register: (id, r) => { routes[id] = r; }, go, ...url, lede, rollAndShow };
})();
