/* Vraki West March site: the DM's travel planner.
   A trip is a row of circles (from the travel map). Each circle takes 1, 2 or 3 days (the DM's knob),
   each day has four shifts, and each shift can hold an event: quiet, a sign, an encounter,
   the Inside Job offer, or something the DM writes. Encounters come with a fight tracker. */
(function () {
  "use strict";
  const VW = window.VW;
  const { esc, uid, clamp, num } = VW.util;
  const store = VW.store;
  const app = VW.app;
  const dice = VW.dice;
  const { __, N_ } = VW.i18n;
  const nDays = (n) => __.n(n, "{n} day", "{n} days");

  /* ---------------- calendar ---------------- */
  const MONTHS = [["Asa", 85], ["Paulin", 110], ["Moacir", 85], ["Adrian", 85]];
  const WEEKDAYS = ["Freeday", "Tollday", "Sannday", "Gannday", "Forrday"];
  const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  function addDays(date, n) {
    let mi = Math.max(0, MONTHS.findIndex((x) => x[0] === date.month));
    let d = clamp(num(date.day, 1), 1, MONTHS[mi][1]) + n, y = num(date.year, 1042);
    while (d > MONTHS[mi][1]) { d -= MONTHS[mi][1]; mi++; if (mi > 3) { mi = 0; y++; } }
    while (d < 1) { mi--; if (mi < 0) { mi = 3; y--; } d += MONTHS[mi][1]; }
    return { month: MONTHS[mi][0], day: d, year: y };
  }
  // Months and weekdays are stored in English (save files work in every language) and shown by their glossary spelling.
  const monthName = (m) => VW.i18n.term(m);
  const dayName = (w) => VW.i18n.term(w);
  const fmtDate = (d, year) => {
    const day = VW.i18n.lang === "en" ? ord(d.day) : d.day;
    return year ? __("{month} {day}, {year} A.G.", { month: monthName(d.month), day, year: d.year }) : __("{month} {day}", { month: monthName(d.month), day });
  };
  const daysIn = (month) => (MONTHS.find((x) => x[0] === month) || MONTHS[0])[1];
  // Keeps a date's day inside its month (an empty day stays empty while it's being typed).
  function fit(date) { if (date && date.day !== "") date.day = clamp(Math.round(num(date.day, 1)), 1, daysIn(date.month)); return date; }
  VW.calendar = { MONTHS, WEEKDAYS, addDays, daysIn, fit, fmtDate, ord, monthName, dayName };

  const SHIFTS = [
    // from: the minute of the day the shift begins, which the Time Keeper turns into its half timehunks (#58)
    { id: "graveyard", name: __("Graveyard"), time: __("12am–6am"), from: 0, always: true },
    { id: "morning", name: __("Morning"), time: __("6am–12pm"), from: 360 },
    { id: "afternoon", name: __("Afternoon"), time: __("12pm–6pm"), from: 720 },
    { id: "night", name: __("Night"), time: __("6pm–12am"), from: 1080, always: true }
  ];
  const TYPES = [
    ["", __("Not rolled")], ["quiet", __("Quiet")], ["omen", __("Sign or omen")], ["encounter", __("Encounter")],
    ["insidejob", __("Inside Job offer")], ["custom", __("Your own event")]
  ];
  const typeName = (t) => (TYPES.find((x) => x[0] === t) || TYPES[0])[1];
  const PACE = { 1: __("Fast"), 2: __("Standard"), 3: __("Slow") };

  /* ---------------- trip model ---------------- */
  function newTrip(data, name) {
    const c = store.state.campaign.date || { month: "Moacir", day: 1, year: 1042 };
    return {
      id: uid("t"), name: name || __("New trip"), from: "Forway", to: "",
      region: (data.regions[0] || {}).id || "", escort: false, valuable: false,
      rollDay: false, danger: false, mode: "shift",
      start: { month: c.month, day: c.day, year: c.year, weekday: "" },
      circles: Array.from({ length: 3 }, () => ({ id: uid("c"), pace: 2, region: "" })),
      events: {}, sel: null, departure: null, notes: ""
    };
  }
  function trip() {
    const s = store.state;
    return s.trips.find((t) => t.id === s.currentTrip) || null;
  }
  const keyOf = (cid, d, s) => cid + ":" + d + ":" + s;
  function dayList(t) {
    const out = [];
    let abs = 0;
    t.circles.forEach((c, ci) => {
      for (let d = 0; d < clamp(num(c.pace, 2), 1, 3); d++) out.push({ circle: c, ci, d, abs: abs++ });
    });
    return out;
  }
  const regionOf = (t, c) => (c && c.region) || t.region;
  function dateFor(t, abs) {
    const d = addDays(t.start, abs);
    const wi = WEEKDAYS.indexOf(t.start.weekday);
    return { date: d, weekday: wi >= 0 ? WEEKDAYS[(wi + abs) % 5] : "" };
  }
  function partySize() {
    const p = store.state.party.filter((m) => m.status !== "away" && m.status !== "dead");
    return p.length || 4;
  }

  /* ---------------- rolling events ---------------- */
  function regionById(data, id) { return data.regions.find((r) => r.id === id) || data.regions[0]; }

  function makeCombatants(data, text) {
    const out = [];
    VW.parse.spawnsFor(VW.parse.stripMd(text), data.creatures).forEach((sp) => {
      const n = Math.max(1, /d/.test(sp.count) ? dice.rollTotal(sp.count) : num(sp.count, 1));
      const who = sp.label ? VW.content.nameL(sp.label) : (sp.ref.label || sp.ref.name).split(" / ")[0];
      const base = sp.hash ? __("Hash {name}", { name: who }) : who;
      for (let i = 0; i < n; i++) {
        const hp = (sp.ref.hp || 10) * (sp.hash ? 2 : 1);
        out.push({ id: uid("k"), name: base + (n > 1 ? " " + (i + 1) : ""), ref: sp.ref.id, ac: sp.ref.ac || 10, hp, max: hp, init: "", cond: "", hash: !!sp.hash });
      }
    });
    return out;
  }

  // The Hash roll from Events & Encounters (issue #42): one d100 per encounter that brings fauna or beasts;
  // on the number or lower they're Hash, and then a d20 of 1 is a legend (the DM runs it from the rules).
  // The number is the road circle's own Hash band from the lore map, through the band table (issue #86), or the
  // region's when the circle has no band. A region with no number (Hifuna, whose table has Hash rows) never rolls.
  function rollHash(data, r, ev, circle) {
    const wild = ev.combatants.filter((k) => !k.hash && data.byId[k.ref] && /^(Beast|Fauna)$/.test(data.byId[k.ref].kind));
    if (!wild.length || !r.hash) return;
    const n = (circle && circle.hash && (data.hashBands || {})[circle.hash]) || r.hash;
    const d = dice.die(100);
    const hit = d <= n;
    const legend = hit && dice.die(20) === 1;
    ev.hashRoll = "d100 " + String(d).padStart(2, "0") + (hit ? " (" + (legend ? __("Hash legend") : __("Hash")) + ")" : "");
    if (!hit) return;
    wild.forEach((k) => { k.hash = true; k.name = __("Hash {name}", { name: k.name }); k.hp *= 2; k.max = k.hp; });
    ev.text += " " + (legend ? __("They look wrong: bigger, patchy, lopsided. Hash. One of them is huge, a legend.") : __("They look wrong: bigger, patchy, lopsided. Hash."));
  }

  function entryEvent(data, regionId, entryIdx, type, circle) {
    const r = regionById(data, regionId);
    const text = r.entries[entryIdx] || "";
    const plain = VW.parse.stripMd((r.entriesL || r.entries)[entryIdx] || text);
    const title = plain.split(/\s+—\s+|\s\(|\s?（|;\s|:\s|：|；/)[0];
    const ev = { type, region: r.id, entry: entryIdx, title: type === "omen" ? __("Sign of: {what}", { what: title }) : title, text: plain, notes: "", combatants: [], resolved: false, round: 1, turn: 0 };
    if (type === "encounter") {
      if (/^roll twice/i.test(plain)) {
        const picks = [];
        while (picks.length < 2) { const i = dice.die(r.entries.length - 1) - 1; if (!picks.includes(i)) picks.push(i); }
        const a = picks.map((i) => VW.parse.stripMd((r.entriesL || r.entries)[i]));
        ev.title = __("Two things at once");
        ev.text = __("Rolled twice: (1) {a} (2) {b}", { a: a[0], b: a[1] });
        ev.combatants = picks.flatMap((i) => makeCombatants(data, r.entries[i]));
      } else ev.combatants = makeCombatants(data, text);
      rollHash(data, r, ev, circle);
      if (ev.hashRoll) ev.roll = ev.hashRoll;
    } else if (type === "omen") {
      ev.text = __("Something hints at this: {what} (tracks, smoke, a rumor, a corpse).", { what: plain });
    }
    return ev;
  }

  // The event roll from Events & Encounters: d6, encounter on 1 up to the circle's danger level (1 Low, 2 Watch out,
  // 3 High; one more on a dangerous trip; two more in Hash band 1 and one more in band 2), at most 1–4, a sign on the
  // next number, nothing on the rest (issues #76, #80).
  const HASH_MORE = { 1: 2, 2: 1 };
  const encRange = (t, c) => Math.min(4, VW.routes.dangerLevel(c) + (t.danger ? 1 : 0) + (HASH_MORE[c && c.hash] || 0));
  const rangeText = (n) => (n > 1 ? "1–" + n : "1");
  function rollEvent(data, t, regionId, circle) {
    const d6 = dice.die(6);
    const enc = encRange(t, circle);
    if (d6 <= enc) { const d12 = dice.die(12); const ev = entryEvent(data, regionId, d12 - 1, "encounter", circle); ev.roll = "d6 " + d6 + ", d12 " + d12 + (ev.hashRoll ? ", " + ev.hashRoll : ""); return ev; }
    if (d6 === enc + 1) { const d12 = dice.die(12); const ev = entryEvent(data, regionId, d12 - 1, "omen"); ev.roll = "d6 " + d6 + ", d12 " + d12; return ev; }
    return { type: "quiet", title: __("Quiet"), text: __("Nothing happens. Describe the scenery, or the food."), notes: "", combatants: [], roll: "d6 " + d6, resolved: false };
  }

  function insideJobEvent(when) {
    return { type: "insidejob", title: __("The Inside Job offer"), text: (when || "") + __("A go-between offers the party a cut for helping the bandits rob the cargo they're guarding."), notes: "", combatants: [], resolved: false, ij: {} };
  }

  function autofill(data, t) {
    let filled = 0;
    if (t.escort && !t.departure) {
      const d6 = dice.die(6), need = t.valuable ? 2 : 1;
      t.departure = { d6, offer: d6 <= need };
      if (d6 <= need && t.circles[0]) {
        const k = keyOf(t.circles[0].id, 0, "morning");
        t.events[k] = insideJobEvent(__("At departure, while the party preps.") + " ");
        t.events[k].roll = "departure d6 " + d6;
        filled++;
      }
    }
    if (t.mode === "circle") {
      t.circles.forEach((c) => {
        const has = Object.keys(t.events).some((k) => k.startsWith(c.id + ":") && t.events[k] && t.events[k].type);
        if (has) return;
        const days = clamp(num(c.pace, 2), 1, 3);
        const d = dice.die(days) - 1, s = dice.die(2) === 1 ? "graveyard" : "night";
        t.events[keyOf(c.id, d, s)] = rollEvent(data, t, regionOf(t, c), c);
        filled++;
      });
    } else {
      dayList(t).forEach(({ circle, d }) => {
        SHIFTS.forEach((s) => {
          if (!s.always && !t.rollDay) return;
          const k = keyOf(circle.id, d, s.id);
          if (t.events[k] && t.events[k].type) return;
          t.events[k] = rollEvent(data, t, regionOf(t, circle), circle);
          filled++;
        });
      });
    }
    return filled;
  }

  /* ---------------- rendering ---------------- */
  const regionOptions = (data, value, inheritLabel) =>
    (inheritLabel ? `<option value="">${esc(inheritLabel)}</option>` : "") +
    data.regions.map((r) => `<option value="${r.id}"${r.id === value ? " selected" : ""}>${esc(r.label || r.name)}</option>`).join("");

  function dotClass(ev) {
    if (!ev || !ev.type) return "none";
    return ev.type + (ev.resolved ? " done" : "");
  }

  async function render(m) {
    const data = await VW.content.data();
    const s = store.state;
    if (!s.trips.length) {
      m.innerHTML = `<div class="page wide tool travel">
        <h1>${__("Travel planner")}</h1>
        <p class="lede">${__('Lay out a trip circle by circle, the way the <a href="#/t/map">travel map</a> draws it. Pick how many days each circle takes, roll the events the rules call for (or set them yourself), then run each shift: monsters, HP, initiative and notes.')}</p>
        <div class="empty"><p>${__("No trips yet.")}</p><button class="btn primary" data-action="trip-new">${__("Plan a trip")}</button></div></div>`;
      return;
    }
    let t = trip();
    if (!t) { s.currentTrip = s.trips[0].id; t = trip(); }
    const days = dayList(t);
    if (!t.sel || !days.some((x) => keyOf(x.circle.id, x.d, "graveyard").split(":").slice(0, 2).join(":") === t.sel.split(":").slice(0, 2).join(":"))) {
      t.sel = days.length ? keyOf(days[0].circle.id, 0, "graveyard") : null;
    }
    const [selCid] = (t.sel || "").split(":");
    const selCircle = t.circles.find((c) => c.id === selCid) || t.circles[0];
    const total = days.length, round = total * 2, deadline = Math.ceil(round * 1.5);
    const counts = { encounter: 0, omen: 0, insidejob: 0, custom: 0, open: 0 };
    Object.values(t.events).forEach((e) => { if (e && counts[e.type] != null) counts[e.type]++; if (e && e.type && e.type !== "quiet" && !e.resolved) counts.open++; });
    const end = total ? dateFor(t, total - 1) : null;

    m.innerHTML = `<div class="page wide tool travel">
      <div class="tool-head">
        <h1>${__("Travel planner")}</h1>
        <div class="trip-pick">
          <label class="sr" for="trip-select">${__("Trip")}</label>
          <select id="trip-select" data-action="trip-pick">${s.trips.map((x) => `<option value="${x.id}"${x.id === t.id ? " selected" : ""}>${esc(x.name || __("Untitled trip"))}</option>`).join("")}</select>
          <button class="btn" data-action="trip-new">${__("New trip")}</button>
          <button class="btn quiet" data-action="trip-delete">${__("Delete trip")}</button>
        </div>
      </div>

      <details class="trip-setup" ${Object.keys(t.events).length ? "" : "open"}>
        <summary>${__("Trip settings")}</summary>
        <div class="setup-grid">
          <label class="f wide2"><span class="f-label">${__("Trip name")}</span><input id="trip-name" data-bind="${tp(t)}.name" value="${esc(t.name)}" data-rerender></label>
          <label class="f"><span class="f-label">${__("From")}</span><input data-bind="${tp(t)}.from" value="${esc(t.from)}" list="map-places"></label>
          <label class="f"><span class="f-label">${__("To")}</span><input data-bind="${tp(t)}.to" value="${esc(t.to)}" list="map-places"></label>
          <datalist id="map-places">${VW.routes.places(data).map((p) => `<option value="${esc(p)}">${p !== VW.content.nameL(p) ? esc(VW.content.nameL(p)) : ""}</option>`).join("")}</datalist>
          <div class="f wide2 map-count"><span class="f-label">${__("Circles from the map")}</span>
            <div><button class="btn" data-action="trip-from-map">${__("Count circles from the map")}</button> <a class="btn quiet" href="#/t/map">${__("Open the map")}</a></div>
            <span class="f-hint">${__("Sets the circles (and each one's encounter table) from the route between From and To.")}</span></div>
          <label class="f wide2"><span class="f-label">${__("Region (encounter table)")}</span><select data-bind="${tp(t)}.region" data-rerender>${regionOptions(data, t.region)}</select>
            <span class="f-hint">${__("Circles can override this below, for trips that cross regions.")}</span></label>
          <div class="f"><span class="f-label">${__("Circles on the map")}</span>
            <div class="stepper"><button class="icon-btn" data-action="circles" data-d="-1" aria-label="${__("One circle fewer")}">−</button>
              <output aria-live="polite">${t.circles.length}</output>
              <button class="icon-btn" data-action="circles" data-d="1" aria-label="${__("One more circle")}">+</button></div></div>
          <div class="f"><span class="f-label">${__("Days per circle, all circles")}</span>
            <div class="seg" role="group" aria-label="${__("Days per circle for every circle")}">${[1, 2, 3].map((p) => `<button data-action="pace-all" data-p="${p}" aria-pressed="${t.circles.every((c) => +c.pace === p)}">${p} <small>${PACE[p]}</small></button>`).join("")}</div></div>
          <div class="f wide2"><span class="f-label">${__("First day of the trip")}</span>
            <div class="date-row">
              <select data-bind="${tp(t)}.start.month" data-rerender aria-label="${__("Month")}">${MONTHS.map(([mo]) => `<option value="${mo}"${t.start.month === mo ? " selected" : ""}>${esc(monthName(mo))}</option>`).join("")}</select>
              <input type="number" min="1" max="${daysIn(t.start.month)}" data-bind="${tp(t)}.start.day" data-rerender value="${esc(t.start.day)}" aria-label="${__("Day")}">
              <input type="number" data-bind="${tp(t)}.start.year" data-rerender value="${esc(t.start.year)}" aria-label="${__("Year")}"><span class="unit">A.G.</span>
              <select data-bind="${tp(t)}.start.weekday" data-rerender aria-label="${__("Weekday")}"><option value="">${__("Weekday (optional)")}</option>${WEEKDAYS.map((w) => `<option value="${w}"${t.start.weekday === w ? " selected" : ""}>${esc(dayName(w))}</option>`).join("")}</select>
            </div></div>
          <fieldset class="f wide2 checks"><legend class="f-label">${__("How events are rolled")}</legend>
            <label><input type="radio" name="mode" value="shift" data-bind="${tp(t)}.mode"${t.mode !== "circle" ? " checked" : ""} data-rerender> ${__("Every Graveyard and Night shift")}</label>
            <label><input type="radio" name="mode" value="circle" data-bind="${tp(t)}.mode"${t.mode === "circle" ? " checked" : ""} data-rerender> ${__("Once per circle (faster for long trips)")}</label>
            <label><input type="checkbox" data-bind="${tp(t)}.rollDay"${t.rollDay ? " checked" : ""}> ${__("Roll Morning and Afternoon too")}</label>
            <label><input type="checkbox" data-bind="${tp(t)}.danger"${t.danger ? " checked" : ""}> ${__("Dangerous trip: one more encounter number on every circle (slow country, night, loud or smelly party, valuable cargo)")}</label>
          </fieldset>
          <fieldset class="f wide2 checks"><legend class="f-label">${__("Cargo")}</legend>
            <label><input type="checkbox" data-bind="${tp(t)}.escort"${t.escort ? " checked" : ""} data-rerender> ${__("This is a cargo escort (the Inside Job offer can happen)")}</label>
            <label><input type="checkbox" data-bind="${tp(t)}.valuable"${t.valuable ? " checked" : ""}> ${__("Valuable cargo (offer at departure on 1–2)")}</label>
            ${t.departure ? `<p class="muted">${__("Departure roll: d6 {n}, {what}", { n: t.departure.d6, what: t.departure.offer ? __("the offer comes before they leave.") : __("no offer at departure.") })} <button class="link" data-action="dep-clear">${__("Roll again next fill")}</button></p>` : ""}
          </fieldset>
        </div>
      </details>

      <div class="trip-actions">
        <button class="btn primary" data-action="autofill">${__("Roll events for empty shifts")}</button>
        <button class="btn" data-action="clear-events">${__("Clear all events")}</button>
        <a class="btn" href="#/t/trip-print">${__("Print or save as PDF")}</a>
        <p class="trip-sum">${total ? __("<b>{days}</b> one way · {start} to {end} · deadline <b>{deadline}</b> if they come back the same way · <b>{rations}</b> rations for {people} people", { days: nDays(total), start: fmtDate(t.start), end: fmtDate(end.date), deadline: nDays(deadline), rations: round * partySize(), people: partySize() }) + boatSum(t) : __("Add a circle to start.")}</p>
        <p class="trip-sum muted">${[__.n(counts.encounter, "{n} encounter", "{n} encounters"), __.n(counts.omen, "{n} sign", "{n} signs"), counts.insidejob ? __("the Inside Job offer") : "", counts.custom ? __("{n} of your own", { n: counts.custom }) : ""].filter(Boolean).join(__(", "))}. ${__("{n} still to run.", { n: counts.open })}</p>
      </div>

      <ol class="route" aria-label="${__("Circles on this trip")}">${t.circles.map((c, ci) => {
        const evs = []; for (let d = 0; d < c.pace; d++) SHIFTS.forEach((sh) => evs.push(t.events[keyOf(c.id, d, sh.id)]));
        const startAbs = t.circles.slice(0, ci).reduce((a, x) => a + num(x.pace, 2), 0);
        return `<li><button class="circle ${c.id === selCircle.id ? "on" : ""}${c.boat ? " boat" : ""}" data-action="pick-circle" data-cid="${c.id}" aria-pressed="${c.id === selCircle.id}"
          aria-label="${c.boat ? __("Circle {n}, {days}, by boat", { n: ci + 1, days: nDays(+c.pace) }) : __("Circle {n}, {days}", { n: ci + 1, days: nDays(+c.pace) })}">
          <span class="c-num">${ci + 1}</span><span class="c-days">${nDays(+c.pace)}</span>
          <span class="c-dots">${evs.map((e) => `<i class="${dotClass(e)}"></i>`).join("")}</span></button>
          <span class="c-date">${fmtDate(addDays(t.start, startAbs))}</span></li>`;
      }).join("")}</ol>

      ${selCircle ? renderCircle(data, t, selCircle) : ""}
      <div id="event-panel">${renderEvent(data, t)}</div>
      <label class="f trip-notes"><span class="f-label">${__("Trip notes")}</span><textarea rows="3" data-bind="${tp(t)}.notes">${esc(t.notes)}</textarea></label>
    </div>`;
  }

  const tp = (t) => "trips." + store.state.trips.indexOf(t);

  // Boat legs (issue #82): circles drawn deep blue (the sea), teal (a lake or a river) or deep green (the Cruro swamps) on the lore map. Passage is the World
  // Lore's fare by the circle (Travel by Circles), one way: 3 pearls a person on the main roads between the kingdoms, 5
  // everywhere else. The circle carries its own (c.fare, set from the map); 5 for a trip saved before it did.
  const BOAT_PEARLS = 5;
  const boatFare = (c) => num(c.fare, BOAT_PEARLS);
  const boatPearls = (t) => t.circles.reduce((n, c) => n + (c.boat ? boatFare(c) : 0), 0) * partySize();
  const boatCircles = (t) => t.circles.filter((c) => c.boat).length;
  const boatSum = (t) => { const b = boatCircles(t); return b ? " · " + __("<b>{n}</b> by boat, passage about {pearls} pearls for {people} people", { n: __.n(b, "{n} circle", "{n} circles"), pearls: boatPearls(t), people: partySize() }) : ""; };

  // The circle's danger (issue #76): the lore map's levels when the trip came from the map (bandits and nature since
  // HusbandOutWorld #435; a trip saved before keeps its bandits, beasts and nature), its Hash band, the DM's pick, and
  // what the event roll uses here. Hash bands 1 and 2 widen the range even over the DM's pick (encRange).
  const LEVELS = [N_("Low"), N_("Watch out"), N_("High")];
  const DANGER_TYPES = { 2: [N_("Bandits"), N_("Nature")], 3: [N_("Bandits"), N_("Beasts"), N_("Nature")] };
  const HASH_BANDS = [N_("Most"), N_("Often"), N_("Sometimes"), N_("Rare"), N_("Rarest")];
  VW.eventRoll = { range: encRange, LEVELS, HASH_BANDS };   // the Random tables page rolls with it too (dm.js)
  function dangerLine(t, c, ci) {
    const types = Array.isArray(c.danger) && DANGER_TYPES[c.danger.length];
    const fromMap = types ? c.danger.map((v, i) => __("{type} {n} {level}", { type: __(types[i]), n: v, level: __(LEVELS[v - 1]) }))
      .concat(c.hash ? [__("Hash band {n} {band}", { n: c.hash, band: __(HASH_BANDS[c.hash - 1]) })] : []).join(" · ") : "";
    const pick = `<select data-bind="${tp(t)}.circles.${ci}.level" data-type="number" data-rerender aria-label="${__("Danger level for this circle")}">
      <option value="0"${!c.level ? " selected" : ""}>${fromMap ? __("From the map") : __("Low (no map levels)")}</option>
      ${[1, 2, 3].map((n) => `<option value="${n}"${+c.level === n ? " selected" : ""}>${n} ${__(LEVELS[n - 1])}</option>`).join("")}</select>`;
    const n = encRange(t, c);
    return `<p class="cd-danger small"><span class="lvl lvl-${VW.routes.dangerLevel(c)}">${__("Danger")}</span> ${pick}
      ${fromMap ? `<span class="muted">${__("Map{n}: {levels}", { n: c.n != null ? " #" + c.n : "", levels: esc(fromMap) })}</span>` : ""}
      <span>${__("Encounter on {enc}, sign on {sign}.", { enc: rangeText(n), sign: n + 1 })}</span></p>`;
  }

  function renderCircle(data, t, c) {
    const ci = t.circles.indexOf(c);
    const startAbs = t.circles.slice(0, ci).reduce((a, x) => a + num(x.pace, 2), 0);
    const r = regionById(data, regionOf(t, c));
    let rows = "";
    for (let d = 0; d < c.pace; d++) {
      const { date, weekday } = dateFor(t, startAbs + d);
      rows += `<div class="day"><div class="day-label"><b>${__("Day {n}", { n: startAbs + d + 1 })}</b><span>${fmtDate(date)}${weekday ? __(", ") + esc(dayName(weekday)) : ""}</span></div>
        <div class="shifts">${SHIFTS.map((sh) => {
          const k = keyOf(c.id, d, sh.id);
          const ev = t.events[k];
          const on = t.sel === k;
          const label = ev && ev.type ? (ev.type === "quiet" ? __("Quiet") : ev.title || typeName(ev.type)) : (sh.always || t.rollDay ? __("Not rolled") : "—");
          return `<button class="shift ${sh.id} ${ev && ev.type ? "has " + ev.type : "unset"} ${ev && ev.resolved ? "done" : ""} ${on ? "on" : ""}" data-action="pick-shift" data-key="${k}" aria-pressed="${on}">
            <span class="s-name">${sh.name}<small>${sh.time}</small></span>
            <span class="s-ev">${ev && ev.type === "omen" ? `<span class="s-tag">${__("Sign")} · </span>` : ev && ev.type === "custom" ? `<span class="s-tag">${__("Yours")} · </span>` : ""}${esc(label)}</span>
            ${ev && ev.combatants && ev.combatants.some((x) => !x.partyId) ? `<span class="s-count">${__.n(ev.combatants.filter((x) => !x.partyId).length, "{n} foe", "{n} foes")}</span>` : ""}
          </button>`;
        }).join("")}</div></div>`;
    }
    const rl = regionById(data, t.region);
    return `<section class="circle-detail" aria-label="${__("Circle {n}", { n: ci + 1 })}">
      <div class="cd-head">
        <h2>${__("Circle {n} <span class=\"muted\">of {total}</span>", { n: ci + 1, total: t.circles.length })}</h2>
        <div class="seg small" role="group" aria-label="${__("Days for this circle")}">${[1, 2, 3].map((p) => `<button data-action="pace" data-cid="${c.id}" data-p="${p}" aria-pressed="${+c.pace === p}">${nDays(p)}</button>`).join("")}</div>
        <label class="inline">${__("Region")} <select data-bind="${tp(t)}.circles.${ci}.region" data-rerender>${regionOptions(data, c.region, __("Same as trip ({region})", { region: rl.label || rl.name }))}</select></label>
        <input class="c-label" data-bind="${tp(t)}.circles.${ci}.label" value="${esc(c.label || "")}" placeholder="${__("Label, like Long Bridge")}" aria-label="${__("Label for this circle")}">
      </div>
      ${c.boat ? `<p class="cd-boat small"><span class="boat-tag">${__("By boat")}</span> ${__("On the water: boats fit Fast. Passage is about {pearls} pearls a person on a merchant boat.", { pearls: boatFare(c) })}</p>` : ""}
      ${dangerLine(t, c, ci)}
      <p class="muted small">${r.places ? __("Encounters here use the {region} table ({places}).", { region: esc(r.label || r.name), places: esc(r.placesL || r.places) }) : __("Encounters here use the {region} table.", { region: esc(r.label || r.name) })}</p>
      ${rows}
    </section>`;
  }

  function locate(t, key) {
    const [cid, d, sh] = (key || "").split(":");
    const ci = t.circles.findIndex((c) => c.id === cid);
    if (ci < 0) return null;
    const abs = t.circles.slice(0, ci).reduce((a, x) => a + num(x.pace, 2), 0) + num(d);
    return { ci, d: num(d), shift: SHIFTS.find((x) => x.id === sh), abs, circle: t.circles[ci] };
  }

  function renderEvent(data, t) {
    const k = t.sel;
    const loc = locate(t, k);
    if (!loc) return "";
    const ev = t.events[k] || { type: "" };
    const base = tp(t) + ".events." + k;
    const { date, weekday } = dateFor(t, loc.abs);
    const regionId = ev.region || regionOf(t, loc.circle);
    const r = regionById(data, regionId);
    const has = !!t.events[k];
    return `<section class="event ${ev.type || "none"}" aria-labelledby="ev-h">
      <div class="ev-head">
        <h2 id="ev-h">${__("Day {n}, {shift}", { n: loc.abs + 1, shift: loc.shift.name })} <span class="muted">${loc.shift.time} · ${fmtDate(date)}${weekday ? __(", ") + esc(dayName(weekday)) : ""}</span></h2>
        <div class="ev-tools">
          <span class="watch-slot" data-watch-slot></span>
          <button class="btn quiet" data-watch-from="${loc.shift.from}" hidden>${__("{shift} on the Time Keeper", { shift: loc.shift.name })} <span class="muted" data-watch-span></span></button>
          <button class="btn" data-action="ev-roll">${__("Roll this shift")}</button>
          ${has ? `<button class="btn quiet" data-action="ev-clear">${__("Clear")}</button>` : ""}
        </div>
      </div>
      <div class="ev-type seg" role="radiogroup" aria-label="${__("What happens")}">${TYPES.map(([v, n]) => `<button role="radio" data-action="ev-type" data-type="${v}" aria-checked="${(ev.type || "") === v}">${n}</button>`).join("")}</div>
      ${ev.type ? `
        ${ev.type === "encounter" || ev.type === "omen" ? `
          <div class="frow ev-pick">
            <label class="f"><span class="f-label">${__("Table")}</span><select data-action="ev-region" aria-label="${__("Encounter table")}">${regionOptions(data, regionId)}</select></label>
            <label class="f grow"><span class="f-label">${__("Entry")}</span><select data-action="ev-entry" aria-label="${__("Table entry")}">
              <option value="">${__("Pick an entry…")}</option>${(r.entriesL || r.entries).map((e, i) => `<option value="${i}"${ev.entry === i && ev.region === r.id ? " selected" : ""}>${i + 1}. ${esc(VW.parse.stripMd(e).slice(0, 90))}</option>`).join("")}</select></label>
            <button class="btn" data-action="ev-d12">${__("Roll d12")}</button>
          </div>` : ""}
        <div class="frow">
          <label class="f grow"><span class="f-label">${__("Title")}</span><input data-bind="${base}.title" id="ev-title" value="${esc(ev.title || "")}" data-rerender></label>
          <label class="f check"><input type="checkbox" data-bind="${base}.resolved" data-rerender${ev.resolved ? " checked" : ""}> ${__("Done")}</label>
        </div>
        <label class="f"><span class="f-label">${__("What the party sees")}</span><textarea rows="2" data-bind="${base}.text">${esc(ev.text || "")}</textarea></label>
        <label class="f"><span class="f-label">${__("DM notes")}</span><textarea rows="2" data-bind="${base}.notes" placeholder="${__("Who was on watch, what they did, loot, consequences…")}">${esc(ev.notes || "")}</textarea></label>
        ${ev.roll ? `<p class="muted small">${__("Rolled: {roll}", { roll: esc(ev.roll) })}</p>` : ""}
        ${ev.type === "insidejob" ? renderInsideJob(data, ev, base) : ""}
        ${ev.type !== "quiet" ? renderCombat(data, t, ev, base) : ""}
      ` : `<p class="muted">${__("Nothing set for this shift. Roll it, or pick what happens above.")}</p>`}
    </section>`;
  }

  /* ---------------- fight tracker ---------------- */
  function party(id) { return store.state.party.find((p) => p.id === id); }
  function combView(c) {
    if (c.partyId) {
      const p = party(c.partyId);
      if (!p) return null;
      return { name: p.name || __("Unnamed"), ac: p.ac, hp: p.hp, max: p.maxHp, temp: p.tempHp, isParty: true, status: p.status };
    }
    return { name: c.name, ac: c.ac, hp: c.hp, max: c.max, isParty: false };
  }
  // Whoever is in the fight, by initiative. An adventurer removed from the party since is out of it.
  function order(ev) {
    return ev.combatants.map((c, i) => ({ c, i })).filter(({ c }) => combView(c)).sort((a, b) => {
      const ai = a.c.init === "" || a.c.init == null ? -999 : num(a.c.init), bi = b.c.init === "" || b.c.init == null ? -999 : num(b.c.init);
      return bi - ai || a.i - b.i;
    });
  }

  function renderCombat(data, t, ev, base) {
    const list = order(ev);
    const groups = { Beast: [], Fauna: [], Person: [] };
    data.creatures.forEach((c) => groups[c.kind].push(c));
    const inParty = new Set(ev.combatants.filter((c) => c.partyId).map((c) => c.partyId));
    const free = store.state.party.filter((p) => !inParty.has(p.id) && p.status !== "away");
    const shown = ev.show && ev.combatants.find((c) => c.id === ev.show);
    const turn = clamp(num(ev.turn), 0, Math.max(0, list.length - 1));
    return `<div class="combat">
      <div class="combat-head">
        <h3>${__("Who's here")}</h3>
        ${list.length ? `<span class="round">${__("Round {n}", { n: num(ev.round, 1) })}</span>
          <button class="btn small" data-action="cb-init">${__("Roll initiative for monsters")}</button>
          <button class="btn small primary" data-action="cb-next">${__("Next turn")}</button>
          <button class="btn small quiet" data-action="cb-reset">${__("Reset round")}</button>` : ""}
      </div>
      ${list.length ? `<div class="table-wrap"><table class="combat-table">
        <thead><tr><th scope="col">${__("Init")}</th><th scope="col">${__("Name")}</th><th scope="col">AC</th><th scope="col">HP</th><th scope="col">${__("Damage or heal")}</th><th scope="col">${__("Conditions")}</th><th scope="col"><span class="sr">${__("Remove")}</span></th></tr></thead>
        <tbody>${list.map(({ c, i }, pos) => {
          const v = combView(c);
          const pct = v.max ? clamp((v.hp / v.max) * 100, 0, 100) : 0;
          const down = v.hp <= 0;
          const cb = base + ".combatants." + i;
          const pb = c.partyId ? "party." + store.state.party.findIndex((p) => p.id === c.partyId) : null;
          return `<tr class="${pos === turn ? "turn" : ""} ${down ? "down" : ""} ${v.isParty ? "pc" : ""}">
            <td><input type="number" class="init" data-bind="${cb}.init" value="${esc(c.init)}" data-rerender aria-label="${__("Initiative for {name}", { name: esc(v.name) })}"></td>
            <td class="nm">${v.isParty ? `<span class="pc-tag">${__("Party")}</span> ${esc(v.name)}` :
              `<input class="cname" data-bind="${cb}.name" value="${esc(c.name)}" aria-label="${__("Name")}">
               ${c.ref ? `<button class="link small" data-action="cb-show" data-id="${c.id}" aria-expanded="${ev.show === c.id}">${__("stats")}</button>` : ""}`}</td>
            <td>${v.isParty ? esc(v.ac) : `<input type="number" class="ac" data-bind="${cb}.ac" value="${esc(c.ac)}" aria-label="AC">`}</td>
            <td class="hp"><div class="hpcell"><span><b>${esc(v.hp)}</b> / ${v.isParty ? esc(v.max) : `<input type="number" class="max" data-bind="${cb}.max" value="${esc(c.max)}" data-rerender aria-label="${__("Max HP")}">`}${v.temp ? ` <small>${__("+{n} temp", { n: v.temp })}</small>` : ""}</span>
              <span class="hpbar"><span style="width:${pct}%"></span></span></div></td>
            <td class="dmg"><input type="number" min="0" id="amt-${c.id}" placeholder="0" aria-label="${__("Amount for {name}", { name: esc(v.name) })}">
              <button class="btn small blood" data-action="cb-dmg" data-i="${i}" data-amt="amt-${c.id}">${__("Dmg")}</button><button class="btn small" data-action="cb-heal" data-i="${i}" data-amt="amt-${c.id}">${__("Heal")}</button></td>
            <td>${pb ? `<input data-bind="${pb}.conditions" value="${esc(party(c.partyId).conditions || "")}" aria-label="${__("Conditions")}">` : `<input data-bind="${cb}.cond" value="${esc(c.cond || "")}" aria-label="${__("Conditions")}">`}</td>
            <td><button class="icon-btn small" data-action="cb-remove" data-i="${i}" aria-label="${__("Remove {name}", { name: esc(v.name) })}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></td>
          </tr>`;
        }).join("")}</tbody></table></div>` : `<p class="muted">${__("No one yet. Add creatures from the stat blocks, a custom foe, or the party.")}</p>`}
      ${shown && data.byId[shown.ref] ? statBlock(data.byId[shown.ref], shown.hash) : ""}
      <div class="combat-add">
        <label class="f"><span class="f-label">${__("Add a creature")}</span>
          <select id="cb-pick">${Object.entries(groups).map(([g, cs]) => `<optgroup label="${g === "Person" ? __("People") : g === "Beast" ? __("Beasts") : __("Fauna")}">${cs.map((c) => `<option value="${c.id}">${esc(c.label || c.name)} (CR ${esc(c.cr)})</option>`).join("")}</optgroup>`).join("")}</select></label>
        <label class="f n"><span class="f-label">${__("How many")}</span><input type="number" id="cb-count" value="1" min="1" max="30"></label>
        <label class="f check"><input type="checkbox" id="cb-hash"> ${__("Hash")}</label>
        <button class="btn" data-action="cb-add">${__("Add")}</button>
        <button class="btn quiet" data-action="cb-custom">${__("Add a custom foe")}</button>
        ${free.length ? `<button class="btn quiet" data-action="cb-party">${__("Add the party ({n})", { n: free.length })}</button>` : store.state.party.length ? "" : `<a class="btn quiet" href="#/t/party">${__("Set up the party")}</a>`}
      </div>
    </div>`;
  }

  const KIND = { Beast: __("Beast"), Fauna: __("Fauna"), Person: __("Person") };
  const SOURCE = { Beast: __("Beasts"), Fauna: __("Fauna"), Person: __("People") };
  function statBlock(c, hash) {
    const nm = c.label || c.name;
    return `<div class="statblock" aria-label="${__("Stat block for {name}", { name: esc(nm) })}">
      <h4>${hash ? esc(__("Hash {name}", { name: nm })) : esc(nm)} <span class="muted">CR ${esc(c.cr)}${hash ? " " + __("(+2-ish, Hash)") : ""} · ${esc(KIND[c.kind] || c.kind)}</span></h4>
      <p>${c.size ? esc(c.size) + " · " : ""}<b>AC</b> ${esc(c.ac)}${c.acNote ? " (" + esc(c.acNote) + ")" : ""} · <b>HP</b> ${hash ? c.hp * 2 : esc(c.hp)}${c.speed ? " · " + esc(c.speed) : ""}${c.statsFrom ? ` · <span class="muted">${__("AC and HP from the 5e {block}", { block: esc(c.statsFrom) })}</span>` : ""}</p>
      ${c.regionL || c.region ? `<p class="muted">${esc(c.regionL || c.region)}</p>` : ""}
      <ul>${(c.traitsL || c.traits).map((tr) => `<li>${tr.name ? `<b>${esc(tr.name)}.</b> ` : ""}${linkDiceText(tr.text)}</li>`).join("")}</ul>
      ${hash ? `<p>${__("<b>Hash:</b> double HP, +2 to attack and damage, special abilities +1d6 damage and +2 save DCs, always hostile. Eating its meat gives 1 Exposure.")}</p>` : ""}
      ${c.loot ? `<p>${__("<b>Loot:</b> {loot}", { loot: esc(c.lootL || c.loot) })}</p>` : ""}
      <p class="small"><a href="${app.docHash(c.source, VW.parse.slug(c.name))}">${__("Open in {page}", { page: esc(SOURCE[c.kind] || c.source.split("/").pop().replace(".md", "")) })}</a></p>
    </div>`;
  }
  // Escapes text and turns dice notation into roll buttons.
  function linkDiceText(s) {
    return esc(s).replace(/\b(\d*d(?:4|6|8|10|12|20|100)(?:[+−-]\d+)?)\b/g, (m) => `<button type="button" class="dice-link" data-action="roll" data-expr="${m.replace("−", "-")}">${m}</button>`);
  }
  VW.statBlock = statBlock;
  VW.linkDiceText = linkDiceText;

  /* ---------------- Inside Job helper ---------------- */
  const CUT = [20, 20, 30, 30, 40, 50]; // d6, from The Inside Job
  function rangeHit(cell, n) {
    const s = String(cell).replace(/\*/g, "");
    let m;
    if ((m = /(\d+)\s*or less/.exec(s))) return n <= +m[1];
    if ((m = /(\d+)\s*or more/.exec(s))) return n >= +m[1];
    if ((m = /(\d+)\s*[–-]\s*(\d+)/.exec(s))) return n >= +m[1] && n <= +m[2];
    return n === parseInt(s, 10);
  }
  function renderInsideJob(data, ev, base) {
    const ij = ev.ij || {};
    const T = data.insideJob;
    const show = (k, label) => ij[k] ? `<p><b>${label}</b> ${esc(ij[k])}</p>` : "";
    const heat = num(store.state.campaign.heat);
    return `<div class="ij">
      <h3>${__("Inside Job helper")}</h3>
      <p class="muted small">${__('Rolls from <a href="{url}">The Inside Job</a>. The Deal roll stays secret: only you see this page.', { url: app.docHash("D&D Campaign/10 - The Inside Job (Bandit Offer).md") })}</p>
      <div class="ij-buttons">
        <button class="btn small" data-action="ij" data-k="gobetween">${__("Go-between (d8)")}</button>
        <button class="btn small" data-action="ij" data-k="cut">${__("Their cut (d6)")}</button>
        <button class="btn small" data-action="ij" data-k="cargo">${__("Cargo (d8)")}</button>
        <label class="inline small">${__("Quest rank")} <select id="ij-rank">${T.value.map((r, i) => `<option value="${esc(VW.parse.stripMd(r[0]))}">${esc(VW.parse.stripMd(data.insideJobL.value[i][0]))}</option>`).join("")}</select></label>
        <button class="btn small" data-action="ij" data-k="value">${__("Cargo value")}</button>
        <button class="btn small" data-action="ij" data-k="pay">${__("Payment (d6)")}</button>
        <label class="inline small">${__("Deal modifier")} <input type="number" id="ij-mod" value="0" class="tiny"></label>
        <button class="btn small blood" data-action="ij" data-k="deal">${__("Deal roll (d10, secret)")}</button>
      </div>
      ${show("gobetween", __("Go-between:"))}${show("cut", __("Cut:"))}${show("cargo", __("Cargo:"))}${show("value", __("Cargo value:"))}${show("pay", __("Payment:"))}${show("deal", __("What's really going on:"))}
      <div class="heat">
        <span><b>${__("Heat")}</b> ${heat}</span>
        <button class="icon-btn small" data-action="heat" data-d="-1" aria-label="${__("Lower Heat")}">−</button>
        <button class="icon-btn small" data-action="heat" data-d="1" aria-label="${__("Raise Heat")}">+</button>
        <button class="btn small" data-action="patrol">${__("Patrol roll (d6 &lt; Heat)")}</button>
        <span class="muted">${__("Talking their way out: DC {dc}", { dc: 10 + 2 * heat })}</span>
      </div>
      ${ij.patrol ? `<p>${esc(ij.patrol)}</p>` : ""}
    </div>`;
  }

  function insideJobRoll(data, ev, k) {
    ev.ij = ev.ij || {};
    const T = data.insideJob, TL = data.insideJobL;
    // The row (rolled on the English table) shown from the translated one.
    const row = (k, n) => { const i = T[k].findIndex((r) => rangeHit(r[0], n)); return i < 0 ? null : TL[k][i]; };
    const P = VW.parse.stripMd;
    if (k === "gobetween") { const n = dice.die(8), r = row("goBetween", n); ev.ij.gobetween = `${n}. ${P(r ? r[1] : "")}${r && r[2] ? " (" + P(r[2]) + ")" : ""}`; }
    if (k === "cut") { const n = dice.die(6); ev.ij.cut = __("d6 {n}: {pct}% of the cargo's value. Each successful DC 13 Persuasion adds 10% (max 60%).", { n, pct: CUT[n - 1] }); }
    if (k === "cargo") { const n = dice.die(8), r = row("cargo", n); ev.ij.cargo = `${n}. ${P(r ? r[1] : "")}${r && r[2] ? " (" + P(r[2]) + ")" : ""}`; }
    if (k === "value") {
      const rank = (document.getElementById("ij-rank") || {}).value;
      const i = Math.max(0, T.value.findIndex((x) => P(x[0]) === rank));
      const r = T.value[i], rl = TL.value[i];
      if (r) {
        const f = /(\d*d\d+)\s*×\s*(\d+)\s*(\w+)/.exec(P(r[2]));
        const unit = { pearls: "{n} pearls", amethysts: "{n} amethysts", aquamarines: "{n} aquamarines", sapphires: "{n} sapphires" }[f && f[3].toLowerCase()];
        if (f) { const roll = dice.rollTotal(f[1]); ev.ij.value = __("{rank}: {dice} = {roll}, × {times} = {total} (honest reward: {reward})", { rank: P(rl[0]), dice: f[1], roll, times: f[2], total: unit ? __(unit, { n: roll * +f[2] }) : roll * +f[2] + " " + f[3], reward: P(rl[1]) }); }
      }
    }
    if (k === "pay") { const n = dice.die(6); ev.ij.pay = `d6 ${n}: ` + (n <= 4 ? __("paid in balls at the hideout or a drop point.") : __("paid in goods from the cargo, which the party has to fence.")); }
    if (k === "deal") {
      const mod = num((document.getElementById("ij-mod") || {}).value);
      const n = dice.die(10), tot = n + mod, r = row("deal", tot);
      ev.ij.deal = `d10 ${n}${mod ? (mod > 0 ? " + " : " − ") + Math.abs(mod) + " = " + tot : ""}: ${P(r ? r[1] : "")}`;
    }
  }

  /* ---------------- print sheet ---------------- */
  // A paper copy of the trip for running it without the site: every day and shift, the fights with
  // blank HP space, the party, the encounter tables for the regions it crosses, and the stat blocks.
  const PRINT_DEFAULTS = { empty: true, party: true, tables: true, stats: true, allStats: false };
  function printOpts() {
    const s = store.state;
    s.printOpts = Object.assign({}, PRINT_DEFAULTS, s.printOpts || {});
    return s.printOpts;
  }

  async function renderPrint(m) {
    const data = await VW.content.data();
    const s = store.state;
    if (!s.trips.length) {
      m.innerHTML = `<div class="page"><h1>${__("Print a trip")}</h1><div class="empty"><p>${__("No trips yet. Plan one first, then come back to print it.")}</p><a class="btn primary" href="#/t/travel">${__("Go to the travel planner")}</a></div></div>`;
      return;
    }
    let t = trip();
    if (!t) { s.currentTrip = s.trips[0].id; t = trip(); }
    const o = printOpts();
    const days = dayList(t);
    const total = days.length, round = total * 2, deadline = Math.ceil(round * 1.5);
    const end = total ? dateFor(t, total - 1) : null;
    const P = VW.parse.stripMd;

    // Regions this trip touches, in route order.
    const regionIds = [];
    const addRegion = (id) => { const r = regionById(data, id); if (r && !regionIds.includes(r.id)) regionIds.push(r.id); };
    addRegion(t.region);
    t.circles.forEach((c) => addRegion(regionOf(t, c)));
    Object.values(t.events).forEach((e) => { if (e && e.region) addRegion(e.region); });

    // Creatures: the ones already in fights, and optionally every one the tables can spawn.
    const refs = [];
    const addRef = (id) => { if (id && data.byId[id] && !refs.includes(id)) refs.push(id); };
    Object.values(t.events).forEach((e) => (e && e.combatants || []).forEach((c) => addRef(c.ref)));
    if (o.allStats) regionIds.forEach((rid) => regionById(data, rid).entries.forEach((en) =>
      VW.parse.spawnsFor(P(en), data.creatures).forEach((sp) => addRef(sp.ref.id))));

    const party = s.party.filter((p) => p.status !== "away");
    const flag = (on, txt) => (on ? `<li>${txt}</li>` : "");

    let body = "";
    t.circles.forEach((c, ci) => {
      const startAbs = t.circles.slice(0, ci).reduce((a, x) => a + num(x.pace, 2), 0);
      const r = regionById(data, regionOf(t, c));
      let dayRows = "";
      for (let d = 0; d < c.pace; d++) {
        const { date, weekday } = dateFor(t, startAbs + d);
        const rows = SHIFTS.map((sh) => {
          const ev = t.events[keyOf(c.id, d, sh.id)];
          if (!ev || !ev.type) {
            if (!o.empty) return "";
            const rolls = sh.always || t.rollDay;
            return `<tr class="ps-blank"><th scope="row">${sh.name}<small>${sh.time}</small></th>
              <td>${rolls ? `<span class="ps-boxes">${__("☐ Quiet ☐ Sign ☐ Encounter ☐ Other")}</span><div class="ps-write"></div>` : `<span class="muted">${__("No roll this shift")}</span>`}</td></tr>`;
          }
          const foes = (ev.combatants || []).filter((x) => !x.partyId);
          return `<tr class="ps-ev ${ev.type}"><th scope="row">${sh.name}<small>${sh.time}</small></th><td>
            <p class="ps-title"><span class="ps-type">${esc(typeName(ev.type))}</span> ${ev.type === "quiet" ? "" : esc(ev.title || "")}${ev.resolved ? ` <span class="muted">${__("(done)")}</span>` : ""}</p>
            ${ev.text && ev.type !== "quiet" ? `<p>${esc(ev.text)}</p>` : ""}
            ${ev.notes ? `<p class="ps-notes"><b>${__("Notes:")}</b> ${esc(ev.notes)}</p>` : ""}
            ${ev.roll ? `<p class="muted small">${__("Rolled: {roll}", { roll: esc(ev.roll) })}</p>` : ""}
            ${ev.type === "insidejob" ? printInsideJob(ev) : ""}
            ${foes.length ? `<table class="ps-foes"><thead><tr><th>${__("Init")}</th><th>${__("Creature")}</th><th>AC</th><th>HP</th><th>${__("Damage taken")}</th><th>${__("Conditions")}</th></tr></thead><tbody>
              ${foes.map((f) => `<tr><td></td><td>${esc(f.name)}</td><td>${esc(f.ac)}</td><td>${esc(f.max)}</td><td></td><td>${esc(f.cond || "")}</td></tr>`).join("")}</tbody></table>` : ""}
            ${ev.type !== "quiet" ? `<div class="ps-write"></div>` : ""}
          </td></tr>`;
        }).join("");
        if (!rows) continue;
        dayRows += `<section class="ps-day"><h3>${__("Day {n}", { n: startAbs + d + 1 })} <span>${fmtDate(date, true)}${weekday ? __(", ") + esc(dayName(weekday)) : ""}</span></h3>
          <table class="ps-shifts"><tbody>${rows}</tbody></table></section>`;
      }
      body += `<section class="ps-circle"><h2>${__("Circle {n} of {total}", { n: ci + 1, total: t.circles.length })}${c.label ? __(": ") + esc(c.label) : ""}
        <span>${nDays(+c.pace)} (${PACE[c.pace]}) · ${__("{region} table", { region: esc(r.label || r.name) })}</span></h2>${dayRows || `<p class="muted">${__("Nothing to print for this circle.")}</p>`}</section>`;
    });

    m.innerHTML = `<div class="page wide tool trip-print">
      <div class="print-controls no-print">
        <div class="tool-head">
          <h1>${__("Print a trip")}</h1>
          <div class="trip-pick">
            <label class="sr" for="ps-trip">${__("Trip")}</label>
            <select id="ps-trip" data-action="trip-pick">${s.trips.map((x) => `<option value="${x.id}"${x.id === t.id ? " selected" : ""}>${esc(x.name || __("Untitled trip"))}</option>`).join("")}</select>
            <a class="btn quiet" href="#/t/travel">${__("Back to the planner")}</a>
          </div>
        </div>
        <p class="lede">${__("A paper copy of this trip, so you can run it without the site. Use your browser's print window to print it or choose <b>Save as PDF</b>.")}</p>
        <fieldset class="checks print-opts"><legend class="f-label">${__("Include")}</legend>
          <label><input type="checkbox" data-bind="printOpts.empty" data-rerender${o.empty ? " checked" : ""}> ${__("Shifts with no event yet, with space to write what happens")}</label>
          <label><input type="checkbox" data-bind="printOpts.party" data-rerender${o.party ? " checked" : ""}> ${party.length ? __("The party ({n})", { n: party.length }) : __("The party (none set up yet)")}</label>
          <label><input type="checkbox" data-bind="printOpts.tables" data-rerender${o.tables ? " checked" : ""}> ${__("Encounter tables for the regions on this trip, to roll at the table")}</label>
          <label><input type="checkbox" data-bind="printOpts.stats" data-rerender${o.stats ? " checked" : ""}> ${__("Stat blocks")}</label>
          <label class="sub"><input type="checkbox" data-bind="printOpts.allStats" data-rerender${o.allStats ? " checked" : ""}${o.stats ? "" : " disabled"}> ${__("Also every creature those tables can bring, not just the fights already set")}</label>
        </fieldset>
        <p><button class="btn primary" data-action="print">${__("Print or save as PDF")}</button></p>
      </div>

      <article class="print-sheet" aria-label="${__("Printable trip sheet")}">
        <header class="ps-head">
          <p class="ps-kicker">${__("Vraki West March · Trip sheet")}</p>
          <h1>${esc(t.name || __("Untitled trip"))}</h1>
          <p class="ps-route">${esc(VW.content.nameL(t.from) || "?")} ${VW.i18n.arrow} ${esc(VW.content.nameL(t.to) || "?")}</p>
          <dl class="ps-facts">
            <div><dt>${__("Dates")}</dt><dd>${total ? __("{start} to {end}", { start: fmtDate(t.start, true), end: fmtDate(end.date, true) }) : "—"}${t.start.weekday ? " " + __("(starts on {day})", { day: esc(dayName(t.start.weekday)) }) : ""}</dd></div>
            <div><dt>${__("Length")}</dt><dd>${__("{circles}, {days} one way", { circles: __.n(t.circles.length, "{n} circle", "{n} circles"), days: nDays(total) })}</dd></div>
            <div><dt>${__("Deadline")}</dt><dd>${__("{days} if they come back the same way", { days: nDays(deadline) })}</dd></div>
            <div><dt>${__("Rations")}</dt><dd>${__("{n} for {people} people, there and back", { n: round * partySize(), people: partySize() })}</dd></div>
            ${boatCircles(t) ? `<div><dt>${__("By boat")}</dt><dd>${__("{n}, passage about {pearls} pearls for {people} people, one way", { n: __.n(boatCircles(t), "{n} circle", "{n} circles"), pearls: boatPearls(t), people: partySize() })}</dd></div>` : ""}
            <div><dt>${__("Region")}</dt><dd>${esc(regionById(data, t.region).label || regionById(data, t.region).name)}</dd></div>
            <div><dt>${__("Events")}</dt><dd>${t.mode === "circle" ? __("One roll per circle") : t.rollDay ? __("Every Graveyard and Night shift, plus Morning and Afternoon") : __("Every Graveyard and Night shift")}</dd></div>
          </dl>
          <ul class="ps-flags">
            ${flag(t.danger, __("Dangerous trip: one more encounter number on every circle"))}
            ${flag(t.escort, t.valuable ? __("Cargo escort: the Inside Job offer can happen (valuable cargo)") : __("Cargo escort: the Inside Job offer can happen"))}
            ${flag(t.departure, t.departure ? __("Departure roll d6 {n}: {what}", { n: t.departure.d6, what: t.departure.offer ? __("the offer comes before they leave") : __("no offer at departure") }) : "")}
          </ul>
          <p class="ps-rule">${__("<b>Event roll:</b> d6 per shift that rolls. An encounter (d12 on the region table) on 1 up to the circle's danger level (1 Low, 2 Watch out, 3 High){plus}, a sign of one (d12) on the next number, the rest = quiet.", { plus: t.danger ? __(", plus one for a dangerous trip") : "" })}</p>
        </header>

        ${o.party && party.length ? `<section class="ps-party"><h2>${__("The party")}</h2>
          <table><thead><tr><th>${__("Name")}</th><th>${__("Class")}</th><th>AC</th><th>HP</th><th>SP</th><th>${__("HP now / notes")}</th></tr></thead><tbody>
          ${party.map((p) => `<tr><td>${esc(p.name || __("Unnamed"))}</td><td>${esc([p.cls, p.level ? __("lvl {n}", { n: p.level }) : ""].filter(Boolean).join(" "))}</td><td>${esc(p.ac)}</td><td>${esc(p.maxHp)}</td><td>${esc(p.maxSp)}</td><td></td></tr>`).join("")}
          </tbody></table></section>` : ""}

        ${body}

        ${t.notes ? `<section class="ps-tripnotes"><h2>${__("Trip notes")}</h2><p>${esc(t.notes)}</p></section>` : ""}

        ${o.tables ? `<section class="ps-tables"><h2>${__("Encounter tables (d12)")}</h2>
          ${regionIds.map((rid) => { const r = regionById(data, rid); return `<div class="ps-table"><h3>${esc(r.label || r.name)}</h3>${r.places ? `<p class="muted small">${esc(r.placesL || r.places)}</p>` : ""}
            <ol>${(r.entriesL || r.entries).map((e) => `<li>${esc(P(e))}</li>`).join("")}</ol></div>`; }).join("")}
        </section>` : ""}

        ${o.stats && refs.length ? `<section class="ps-stats"><h2>${__("Stat blocks")}</h2>${refs.map((id) => statBlock(data.byId[id], false)).join("")}</section>` : ""}

        <p class="ps-foot muted small">${__("Printed {date} from the Vraki West March travel planner.", { date: esc(new Date().toLocaleDateString(VW.i18n.locale)) })}</p>
      </article>
    </div>`;
  }

  function printInsideJob(ev) {
    const ij = ev.ij || {};
    const rows = [["gobetween", __("Go-between:")], ["cut", __("Cut:")], ["cargo", __("Cargo:")], ["value", __("Cargo value:")], ["pay", __("Payment:")], ["deal", __("What's really going on:")], ["patrol", __("Patrol:")]]
      .filter(([k]) => ij[k]).map(([k, l]) => `<li><b>${l}</b> ${esc(ij[k])}</li>`).join("");
    const heat = num(store.state.campaign.heat);
    return `<ul class="ps-ij">${rows}<li>${__("<b>Heat</b> {n} · talking their way out: DC {dc}", { n: heat, dc: 10 + 2 * heat })}</li></ul>`;
  }

  /* ---------------- trips from the map ---------------- */
  // Fills a trip's circles from a route found on the map (VW.routes.find).
  function applyRoute(data, t, res) {
    const pace = t.circles.length && t.circles.every((c) => +c.pace === +t.circles[0].pace) ? +t.circles[0].pace : 2;
    t.circles = VW.routes.toCircles(data, res, pace);
    const list = t.circles;
    Promise.all([VW.routes.world(), VW.routes.fares()]).then(([w, fare]) => {   // the lore map's danger levels for each circle (issue #76); none offline or without the file
      if (t.circles !== list || !VW.routes.attachDanger(w, res, list, data, fare)) return;
      list.forEach((c) => { if (c.boat) c.pace = 1; });   // boats fit Fast (Travel by Circles); the DM can change it
      store.save(); app.rerender();
    });
    t.events = {}; t.departure = null;
    t.from = res.from; t.to = res.to;
    const first = res.legs[0] && VW.routes.regionId(data, res.legs[0].region);
    if (first) t.region = first;
    t.sel = null;
  }
  // Starts a new trip along a route (used by the map page's "Plan this trip").
  function planRoute(data, res) {
    const s = store.state;
    const nt = newTrip(data, __("{from} to {to}", { from: VW.content.nameL(res.from), to: VW.content.nameL(res.to) }));
    applyRoute(data, nt, res);
    s.trips.push(nt); s.currentTrip = nt.id; store.save();
    VW.toast(__("{circles} from {from} to {to}.", { circles: __.n(res.circles, "{n} circle", "{n} circles"), from: VW.content.nameL(res.from), to: VW.content.nameL(res.to) }));
  }

  /* ---------------- actions ---------------- */
  async function onAction(a, el) {
    const data = await VW.content.data();
    const s = store.state;
    let t = trip();
    const save = () => { store.save(); app.rerender(); };
    switch (a) {
      case "trip-new": {
        const nt = newTrip(data, __("Trip {n}", { n: s.trips.length + 1 }));
        s.trips.push(nt); s.currentTrip = nt.id; save();
        setTimeout(() => { const i = document.getElementById("trip-name"); if (i) { i.focus(); i.select(); } }, 50);
        return;
      }
      case "trip-delete":
        if (!t || !confirm(__("Delete “{name}” and all its events?", { name: t.name || __("this trip") }))) return;
        s.trips.splice(s.trips.indexOf(t), 1); s.currentTrip = s.trips[0] ? s.trips[0].id : null; save(); return;
    }
    if (!t) return;
    const ev = t.events[t.sel];
    switch (a) {
      case "trip-from-map": {
        const res = VW.routes.find(data, t.from, t.to);
        if (!res) { VW.toast(t.from && t.to ? __("No route on the map joins {a} and {b}. Check the spelling, or set the circles yourself.", { a: t.from, b: t.to }) : __("Fill in From and To first."), "error"); return; }
        if (Object.keys(t.events).length && !confirm(__("This replaces the circles and clears this trip's events. Go ahead?"))) return;
        applyRoute(data, t, res);
        VW.toast(res.legs.length > 1 ? __("{circles} via {places}.", { circles: __.n(res.circles, "{n} circle", "{n} circles"), places: res.legs.slice(0, -1).map((l) => VW.content.nameL(l.to)).join(__(", ")) }) : __.n(res.circles, "{n} circle.", "{n} circles."));
        return save();
      }
      case "circles": {
        if (+el.dataset.d > 0) t.circles.push({ id: uid("c"), pace: t.circles.length ? t.circles[t.circles.length - 1].pace : 2, region: "" });
        else if (t.circles.length > 1) {
          const gone = t.circles[t.circles.length - 1];
          const used = Object.keys(t.events).some((k) => k.startsWith(gone.id + ":") && t.events[k] && t.events[k].type);
          if (used && !confirm(__("The last circle has events. Remove it anyway?"))) return;
          t.circles.pop();
          Object.keys(t.events).forEach((k) => { if (k.startsWith(gone.id + ":")) delete t.events[k]; });
        }
        return save();
      }
      case "pace-all": t.circles.forEach((c) => { c.pace = +el.dataset.p; }); return save();
      case "pace": { const c = t.circles.find((x) => x.id === el.dataset.cid); if (c) c.pace = +el.dataset.p; return save(); }
      case "pick-circle": t.sel = keyOf(el.dataset.cid, 0, "graveyard"); return save();
      case "pick-shift": t.sel = el.dataset.key; store.save(); app.rerender().then(() => { const p = document.getElementById("event-panel"); if (p && p.getBoundingClientRect().top > innerHeight - 80) p.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }); return;
      case "autofill": { const n = autofill(data, t); VW.toast(n ? __.n(n, "Rolled {n} shift.", "Rolled {n} shifts.") : __("Every shift that needs a roll already has one.")); return save(); }
      case "clear-events":
        if (!Object.keys(t.events).length || !confirm(__("Clear every event on this trip, including fights and notes?"))) return;
        t.events = {}; t.departure = null; return save();
      case "dep-clear": t.departure = null; return save();
      case "ev-roll": {
        const loc = locate(t, t.sel);
        if (ev && (ev.notes || (ev.combatants || []).length) && !confirm(__("Replace this shift's event? Its notes and fight go too."))) return;
        t.events[t.sel] = rollEvent(data, t, regionOf(t, loc.circle), loc.circle);
        return save();
      }
      case "ev-clear": delete t.events[t.sel]; return save();
      case "ev-type": {
        const type = el.dataset.type;
        if (!type) { delete t.events[t.sel]; return save(); }
        const cur = t.events[t.sel] || { notes: "", combatants: [], resolved: false };
        cur.type = type;
        if (type === "quiet") { cur.title = __("Quiet"); cur.text = cur.text || __("Nothing happens. Describe the scenery, or the food."); }
        if (type === "insidejob") Object.assign(cur, insideJobEvent(""), { notes: cur.notes, combatants: cur.combatants || [] });
        if (type === "custom") { cur.title = cur.title && cur.title !== "Quiet" && cur.title !== __("Quiet") ? cur.title : ""; }
        if ((type === "encounter" || type === "omen") && cur.entry == null) { cur.title = cur.title === "Quiet" || cur.title === __("Quiet") ? "" : cur.title; }
        cur.combatants = cur.combatants || [];
        t.events[t.sel] = cur;
        save();
        if (type === "custom") setTimeout(() => { const i = document.getElementById("ev-title"); if (i) i.focus(); }, 50);
        return;
      }
      case "ev-d12": {
        const loc = locate(t, t.sel);
        const rid = (ev && ev.region) || regionOf(t, loc.circle);
        const n = dice.die(12);
        const keep = ev ? ev.notes : "";
        const fresh = entryEvent(data, rid, n - 1, ev && ev.type === "omen" ? "omen" : "encounter", loc && loc.circle);
        t.events[t.sel] = Object.assign(fresh, { notes: keep, roll: "d12 " + n + (fresh.hashRoll ? ", " + fresh.hashRoll : "") });
        return save();
      }
      case "cb-init": ev.combatants.forEach((c) => { if (!c.partyId) c.init = dice.die(20); }); ev.turn = 0; return save();
      case "cb-next": {
        const n = order(ev).length; if (!n) return;
        ev.turn = num(ev.turn) + 1; if (ev.turn >= n) { ev.turn = 0; ev.round = num(ev.round, 1) + 1; }
        return save();
      }
      case "cb-reset": ev.turn = 0; ev.round = 1; return save();
      case "cb-show": ev.show = ev.show === el.dataset.id ? null : el.dataset.id; return save();
      case "cb-remove": ev.combatants.splice(+el.dataset.i, 1); return save();
      case "cb-dmg": case "cb-heal": {
        const c = ev.combatants[+el.dataset.i];
        const input = document.getElementById(el.dataset.amt);
        const v = Math.max(0, num(input && input.value));
        if (!c || !v) return;
        if (c.partyId) { const p = party(c.partyId); if (p) (a === "cb-dmg" ? VW.members.damage : VW.members.heal)(p, v); }
        else c.hp = a === "cb-dmg" ? Math.max(0, num(c.hp) - v) : Math.min(num(c.max), num(c.hp) + v);
        return save();
      }
      case "cb-add": {
        const id = document.getElementById("cb-pick").value;
        const cnt = clamp(num(document.getElementById("cb-count").value, 1), 1, 30);
        const hash = document.getElementById("cb-hash").checked;
        const cr = data.byId[id];
        if (!cr) return;
        const existing = ev.combatants.filter((x) => x.ref === id).length;
        for (let i = 0; i < cnt; i++) {
          const hp = (cr.hp || 10) * (hash ? 2 : 1);
          const nm = (cr.label || cr.name).split(" / ")[0];
          ev.combatants.push({ id: uid("k"), name: (hash ? __("Hash {name}", { name: nm }) : nm) + (cnt > 1 || existing ? " " + (existing + i + 1) : ""), ref: id, ac: cr.ac || 10, hp, max: hp, init: "", cond: "", hash });
        }
        return save();
      }
      case "cb-custom": ev.combatants.push({ id: uid("k"), name: __("New foe"), ref: "", ac: 12, hp: 10, max: 10, init: "", cond: "" }); return save();
      case "cb-party": {
        const inParty = new Set(ev.combatants.filter((c) => c.partyId).map((c) => c.partyId));
        s.party.filter((p) => !inParty.has(p.id) && p.status !== "away").forEach((p) => ev.combatants.push({ id: uid("k"), partyId: p.id, init: "" }));
        return save();
      }
      case "ij": insideJobRoll(data, ev, el.dataset.k); return save();
      case "heat": s.campaign.heat = Math.max(0, num(s.campaign.heat) + num(el.dataset.d)); return save();
      case "patrol": {
        const n = dice.die(6), h = num(s.campaign.heat);
        ev.ij = ev.ij || {};
        ev.ij.patrol = __("Patrol roll d6 {n} against Heat {h}: {what}", { n, h, what: n < h ? __("a patrol finds them.") : __("no patrol today.") });
        return save();
      }
    }
  }

  async function onInput(el) {
    const t = trip();
    const data = await VW.content.data();
    const a = el.dataset.action;
    if (a === "trip-pick") { store.state.currentTrip = el.value; store.save(); app.rerender(); return; }
    if (!t) return;
    const ev = t.events[t.sel];
    if (a === "ev-region" && ev) { ev.region = el.value; ev.entry = null; store.save(); app.rerender(); }
    if (a === "ev-entry" && ev && el.value !== "") {
      const loc = locate(t, t.sel);
      const rid = ev.region || regionOf(t, loc.circle);
      const keep = ev.notes;
      if ((ev.combatants || []).length && !confirm(__("Replace the creatures here with the ones from this entry?"))) {
        const fresh = entryEvent(data, rid, +el.value, ev.type === "omen" ? "omen" : "encounter");
        Object.assign(ev, { region: rid, entry: +el.value, title: fresh.title, text: fresh.text });
      } else {
        t.events[t.sel] = Object.assign(entryEvent(data, rid, +el.value, ev.type === "omen" ? "omen" : "encounter", loc && loc.circle), { notes: keep });
      }
      store.save(); app.rerender();
    }
  }

  app.register("travel", { title: N_("Travel planner"), nav: N_("Travel planner"), role: "dm", order: 1, render, onAction, onInput });
  app.register("trip-print", {
    title: N_("Print a trip"), nav: null, role: "dm", render: renderPrint,
    onAction(a) { if (a === "print") window.print(); },
    onInput(el) { if (el.dataset.action === "trip-pick") { store.state.currentTrip = el.value; store.save(); app.rerender(); } }
  });
  VW.travel = { SHIFTS, dayList, keyOf, planRoute };
})();
