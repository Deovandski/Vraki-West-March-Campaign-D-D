/* Vraki West March site: the Vraki calendar (VW.calendar): its months and weekdays, counting days on and off, and how a
   date reads. The travel planner, the Campaign page, the travel map and the Castle Mood use it. */
import "./i18n.js";
import "./core.js";
(function () {
  "use strict";
  const VW = window.VW;
  const { clamp, num } = VW.util;
  const { __ } = VW.i18n;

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
})();
