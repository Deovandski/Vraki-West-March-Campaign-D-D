/* The Vraki calendar and the mood of Bahyum's castle (src/scripts/calendar.js, mood.js). The mood itself is worked out by
   the lore site's Bahyum-meter, which is tested there; here it gets a stand-in that lines the two calendars up in the
   same way, so what is tested is this site's side: an in-world date has to ask about the right Earth day. */
import test from "node:test";
import assert from "node:assert/strict";
import { openHtml } from "./fake-page.js";

const STAND_IN = `window.CastleMood = (function () {
  var M = [85, 110, 85, 85], DAY = 86400000;
  function vraki(day) {
    var y = day.getUTCFullYear(), n = Math.round((day - Date.UTC(y, 0, 1)) / DAY) + 1;
    if (new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1 && n > 59) n--;
    for (var m = 0; n > M[m]; m++) n -= M[m];
    return { month: m + 1, day: n, year: y - 2019 + 1093 };
  }
  return {
    load: function (tag, html) { return fetch(html).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (t) { tag.innerHTML = t; }); },
    mood: function (day) { var v = vraki(day); return { vraki: v, band: v.month === 1 ? 5 : 1 + Math.floor((v.day - 1) / 10) % 4 }; }
  };
})();`;
const serve = {};
await openHtml('<!doctype html><html><head></head><body></body></html>', undefined, { serve });
await import("../src/scripts/mood.js");
const cal = VW.calendar;
const on = (month, day, year = 1042) => ({ month, day, year });

test("A Vraki year has 365 days, and counting on goes into the next one", () => {
  assert.equal(cal.MONTHS.reduce((n, m) => n + m[1], 0), 365);
  assert.deepEqual(cal.addDays(on("Asa", 85), 1), on("Paulin", 1));
  assert.deepEqual(cal.addDays(on("Adrian", 85), 1), on("Asa", 1, 1043));
  assert.deepEqual(cal.addDays(on("Asa", 1), -1), on("Adrian", 85, 1041));
  for (const n of [1, 84, 365, 366, 2000]) {
    assert.deepEqual(cal.addDays(cal.addDays(on("Moacir", 21), n), -n), on("Moacir", 21), n);
  }
  assert.deepEqual(cal.addDays(on("Moacir", 21), 365), on("Moacir", 21, 1043));
});

test("A day that its month doesn't have moves to one that it has", () => {
  assert.deepEqual(cal.fit(on("Asa", 110)), on("Asa", 85));
  assert.deepEqual(cal.fit(on("Paulin", 110)), on("Paulin", 110));
  assert.deepEqual(cal.fit(on("Asa", -3)), on("Asa", 1));
  assert.equal(cal.fit({ month: "Asa", day: "" }).day, "", "a field that is being typed in stays empty");
  assert.equal(cal.fit(null), null);
  assert.equal(cal.daysIn("Nothing"), 85);
});

test("How a date reads", () => {
  assert.equal(cal.fmtDate(on("Moacir", 21), true), "Moacir 21st, 1042 A.G.");
  assert.equal(cal.fmtDate(on("Asa", 2)), "Asa 2nd");
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 101, 111].map(cal.ord), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "101st", "111th"]);
});

test("Without the lore site's files there is no mood, and a later visit tries again", async () => {
  assert.equal(await VW.mood.load(), null);
  assert.equal(VW.mood.calc, null);
  serve["data/castle-mood.js"] = STAND_IN;
  assert.equal(await VW.mood.load(), null, "its settings are still missing");
  serve["data/castle-mood.html"] = '<div data-castle-mood-root data-epoch="2019,1093"></div>';
  assert.equal(await VW.mood.load(), VW.mood.calc);
  assert.ok(VW.mood.calc);
});

test("Every day of a Vraki year asks about its own Earth day, in a leap year too", async () => {
  const calc = await VW.mood.load();
  for (const year of [1042, 1094, 974]) {   // 1968, 2020 and 1900: two leap years, and a hundred that isn't one
    for (const [month, days] of cal.MONTHS) for (let day = 1; day <= days; day++) assert.deepEqual(calc.on(on(month, day, year)).date, on(month, day, year));
  }
});

test("How many days in a row the castle has been in its mood", async () => {
  const calc = await VW.mood.load();
  assert.deepEqual([calc.on(on("Asa", 1)).band, calc.on(on("Asa", 1)).days], [5, 1]);
  assert.equal(calc.on(on("Asa", 12)).days, 12);
  assert.equal(calc.on(on("Asa", 80)).days, 60, "it stops looking back after 60 days");
  assert.deepEqual([calc.on(on("Paulin", 14)).band, calc.on(on("Paulin", 14)).days], [2, 4]);
});

test("Today is today's Earth date, whatever the hour", async () => {
  const calc = await VW.mood.load(), now = Date.now;
  Date.now = () => Date.UTC(2027, 0, 2, 23, 59);
  assert.deepEqual(calc.today().date, on("Asa", 2, 1101));
  Date.now = () => Date.UTC(2028, 1, 29, 0, 1);
  assert.deepEqual(calc.today().date, on("Asa", 59, 1102), "February 29 is a second February 28");
  Date.now = now;
});
