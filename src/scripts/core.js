/* Vraki West March site: shared helpers, dice engine and the save state. */
import "./i18n.js";
(function () {
  "use strict";
  const VW = (window.VW = window.VW || {});
  const { __ } = VW.i18n;

  /* ---------------- small helpers ---------------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (p) => (p || "x") + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const num = (v, d) => { const n = parseFloat(v); return isFinite(n) ? n : (d == null ? 0 : d); };
  const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");
  // English-only helper kept for old callers; translated text uses __.n(n, "{n} day", "{n} days").
  const plural = (n, one, many) => n + " " + (n === 1 ? one : (many || one + "s"));
  VW.util = { esc, uid, clamp, num, encPath, plural };

  /* ---------------- dice ---------------- */
  // crypto-backed die roll, 1..sides
  function die(sides) {
    if (sides <= 1) return 1;
    const buf = new Uint32Array(1);
    const max = Math.floor(0xffffffff / sides) * sides;
    let x;
    do { crypto.getRandomValues(buf); x = buf[0]; } while (x >= max);
    return (x % sides) + 1;
  }

  // Parses and rolls expressions like "2d6+3", "d20", "4d6kh3", "2d20kl1 - 1", "d%".
  // Returns { total, parts:[{text, rolls, kept, value}], expr } or throws on bad input.
  function roll(expr) {
    const clean = String(expr || "").toLowerCase().replace(/\s+/g, "").replace(/−|–/g, "-").replace(/d%/g, "d100");
    if (!clean) throw new Error(__("Type a roll, like 2d6+3."));
    if (!/^[+-]?(\d*d\d+(k[hl]\d+)?|\d+)([+-](\d*d\d+(k[hl]\d+)?|\d+))*$/.test(clean)) {
      throw new Error(__("That doesn't look like a roll. Try 2d6+3, d20, or 4d6kh3."));
    }
    const terms = clean.match(/[+-]?[^+-]+/g);
    let total = 0;
    const parts = [];
    terms.forEach((t) => {
      const sign = t[0] === "-" ? -1 : 1;
      const body = t.replace(/^[+-]/, "");
      const m = /^(\d*)d(\d+)(?:k([hl])(\d+))?$/.exec(body);
      if (m) {
        const n = clamp(parseInt(m[1] || "1", 10), 1, 200);
        const sides = clamp(parseInt(m[2], 10), 1, 1000);
        const rolls = Array.from({ length: n }, () => die(sides));
        let kept = rolls.map((v, i) => i);
        if (m[3]) {
          const k = clamp(parseInt(m[4], 10), 0, n);
          const order = rolls.map((v, i) => [v, i]).sort((a, b) => (m[3] === "h" ? b[0] - a[0] : a[0] - b[0]));
          kept = order.slice(0, k).map((x) => x[1]);
        }
        const value = kept.reduce((s, i) => s + rolls[i], 0) * sign;
        total += value;
        parts.push({ text: (sign < 0 ? "−" : "") + body, rolls, kept, sides, value });
      } else {
        const value = parseInt(body, 10) * sign;
        total += value;
        parts.push({ text: (sign < 0 ? "−" : "+") + body, rolls: null, value });
      }
    });
    return { expr: String(expr).trim(), total, parts };
  }

  // Quiet roll used by the tools: returns a number (0 for bad input).
  function rollTotal(expr) { try { return roll(expr).total; } catch (e) { return 0; } }

  function describe(res) {
    return res.parts.map((p) => {
      if (!p.rolls) return p.text;
      const kept = p.rolls.filter((v, i) => p.kept.includes(i));
      const dropped = p.rolls.filter((v, i) => !p.kept.includes(i));
      return p.text + " [" + kept.join(", ") + (dropped.length ? __("; dropped {list}", { list: dropped.join(", ") }) : "") + "]";
    }).join(" ");
  }
  VW.dice = { die, roll, rollTotal, describe };

  /* ---------------- save state ---------------- */
  const KEY = "vraki-west-march:v1";
  const VERSION = 1;

  function blankState() {
    return {
      app: "vraki-west-march", version: VERSION, savedAt: null,
      role: "player",
      trips: [], currentTrip: null,
      party: [],
      campaign: {
        name: __("My West March"), date: { month: "Moacir", day: 1, year: 1042 },
        moodFrom: "vraki", mood: 1, heat: 0, reputation: {}, log: [], notes: "",
        cityPins: {}   // the DM's own pins on the city views: { forway: [{ id, x, y, name, text }] }
      },
      player: { characters: [] },
      diceLog: []
    };
  }

  let state = blankState();
  let timer = null, waiting = null;
  const listeners = new Set();
  let storageOk = true;
  // Saved data that couldn't be read (cut short, say) is kept here, and the save menu can download it.
  const OLD_KEY = KEY + ":unreadable";
  let unreadable = null;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        try { state = upgrade(JSON.parse(raw)); } catch (e) { localStorage.setItem(OLD_KEY, raw); }   // before the next save writes over it
      }
      unreadable = localStorage.getItem(OLD_KEY);
    } catch (e) { storageOk = false; }
    return state;
  }

  // Fills in anything a saved file from an older version is missing.
  function upgrade(s) {
    const b = blankState();
    if (!s || typeof s !== "object") return b;
    const obj = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
    const objs = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object" && !Array.isArray(y)) : []);
    const out = Object.assign(b, s);
    out.campaign = Object.assign(blankState().campaign, obj(s.campaign));
    out.campaign.date = Object.assign(blankState().campaign.date, obj(out.campaign.date));
    out.campaign.reputation = obj(out.campaign.reputation);
    out.campaign.log = objs(out.campaign.log);
    out.campaign.cityPins = obj(out.campaign.cityPins);
    Object.keys(out.campaign.cityPins).forEach((k) => { out.campaign.cityPins[k] = objs(out.campaign.cityPins[k]); });
    out.campaign.moodLog = Array.isArray(out.campaign.moodLog) ? out.campaign.moodLog : [];
    out.player = Object.assign(blankState().player, obj(s.player));
    out.player.characters = objs(out.player.characters);
    out.party = objs(out.party);
    out.diceLog = objs(out.diceLog);
    out.trips = objs(out.trips);
    out.trips.forEach((t) => {
      t.circles = objs(t.circles);
      t.start = Object.assign(blankState().campaign.date, obj(t.start));
      t.events = obj(t.events);
      Object.keys(t.events).forEach((k) => {
        const e = t.events[k];
        if (!e || typeof e !== "object") delete t.events[k]; else e.combatants = objs(e.combatants);
      });
    });
    out.version = VERSION;
    // Saves from before the Castle Mood calculator had six moods, moved by a daily roll. One in use (moved off 1, or
    // rolled) stays as the DM's own pick, on the lore's five; the sixth, Rampage, is part of Furious now.
    const c = out.campaign;
    if (s.campaign && !s.campaign.moodFrom && (num(c.mood, 1) !== 1 || (c.moodLog || []).length)) {
      c.moodFrom = "dm";
      c.mood = clamp(num(c.mood, 1), 1, 5);
    }
    return out;
  }

  // A save file can come from anyone. What people type (TEXT) is escaped wherever it's shown; everything else in a
  // save is an id, a number or a choice, so it has no business holding a <, a > or a quote mark.
  const TEXT = /^(name|title|text|notes|player|people|cls|conditions|cond|diedOn|from|to|label|who|what|date|patrol|source|expr|detail|roll|moodLog|ij)$/;
  function clean(v, key, free) {
    free = free || TEXT.test(key);
    if (typeof v === "string") return free ? v : v.replace(/[<>"]/g, "");
    if (Array.isArray(v)) return v.map((x) => clean(x, key, key === "moodLog"));
    if (v && typeof v === "object") {
      const out = {};
      Object.keys(v).forEach((k) => {
        if (k === "__proto__" || k === "constructor" || k === "prototype") return;
        out[key === "reputation" ? k : k.replace(/[<>"]/g, "")] = clean(v[k], k, key === "ij");
      });
      return out;
    }
    return v;
  }

  function save(now) {
    clearTimeout(timer);
    const run = () => {
      waiting = null;
      state.savedAt = new Date().toISOString();
      try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; } catch (e) { storageOk = false; }
      listeners.forEach((fn) => fn(state));
    };
    waiting = now ? null : run;
    if (now) run(); else timer = setTimeout(run, 350);
  }
  // Another page of the site opens: what was typed in the last moment is saved first.
  function flush() { if (waiting) { clearTimeout(timer); waiting(); } }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });

  function exportFile() {
    state.savedAt = new Date().toISOString();
    download(JSON.stringify(state, null, 2), String(state.campaign.name || "west-march").replace(/[^\w-]+/g, "-").toLowerCase());
  }
  function exportUnreadable() { if (unreadable) download(unreadable, "west-march-unreadable"); }

  function download(text, name) {
    const blob = new Blob([text], { type: "application/json" });
    const a = document.createElement("a");
    const day = new Date().toISOString().slice(0, 10);
    a.download = name + "-" + day + ".json";
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function importText(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error(__("That file isn't valid JSON.")); }
    if (!data || data.app !== "vraki-west-march") throw new Error(__("That file isn't a Vraki West March save."));
    state = upgrade(clean(data, ""));
    save(true);
    return state;
  }

  function reset() { const role = state.role; state = blankState(); state.role = role; save(true); }

  // get/set by dotted path, e.g. "trips.0.name"
  function getPath(path, obj) {
    return path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj || state);
  }
  function setPath(path, value, obj) {
    const keys = path.split(".");
    let o = obj || state;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (key === "__proto__" || key === "constructor" || key === "prototype") return;   // as clean() does
      if (i === keys.length - 1) { o[key] = value; return; }
      if (o[key] == null) o[key] = {};
      o = o[key];
    }
  }

  VW.store = {
    get state() { return state; },
    KEY, load, save, flush, exportFile, exportUnreadable, importText, reset, getPath, setPath,
    onSave: (fn) => listeners.add(fn),
    get storageOk() { return storageOk; },
    get unreadable() { return unreadable; }
  };

  /* ---------------- toast ---------------- */
  // Loads another site's component (a script and its stylesheet, copied into data/ at deploy) the first time a page
  // needs it, and resolves with window[global]. Not linked from a page on purpose: they may be missing (the site works without them). Used by the
  // Time Keeper (#58) and the Castle Mood. A missing file rejects, and a later call tries again.
  const loading = {};
  VW.loadOnce = function (global, js, css) {
    if (window[global]) return Promise.resolve(window[global]);
    if (!loading[js]) {
      loading[js] = new Promise((resolve, reject) => {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = css;
        document.head.appendChild(link);
        const s = document.createElement("script");
        s.src = js;
        s.onload = () => (window[global] ? resolve(window[global]) : reject(new Error("no " + global + " in " + js)));
        s.onerror = () => { link.remove(); s.remove(); delete loading[js]; reject(new Error("no " + js)); };
        document.head.appendChild(s);
      });
    }
    return loading[js];
  };

  VW.toast = function (msg, kind) {
    let el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.className = "toast show" + (kind ? " " + kind : "");
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = "toast"; }, 3200);
  };
})();
