/* The mood of Bahyum's castle on any day, worked out by the lore site's Today's Bahyum-meter.
   Not a component of this site: the calculator (data/castle-mood.js, data/castle-mood.css) and its settings
   (data/castle-mood.html: the Vraki months and the year they line up with) are copied from www.husbandoutworld.com by
   the Pages workflow and never edited here. How it works: the top of
   https://github.com/Deovandski/HusbandOutWorld/blob/main/tools/castle_mood.py

   The calculator goes from an Earth date (its UTC day) to a Vraki date to a mood. For an in-world date, this file finds
   the Earth day that lines up with it and asks the calculator, so its steps are never written twice. The lore's sign
   itself isn't shown: it can only show today's real date. When the files are missing, load() gives null and the DM
   picks the mood by hand (dm.js).

     const calc = await VW.mood.load();        null when it can't load; VW.mood.calc is the same once loaded
     calc.on({ month: "Moacir", day: 21, year: 1042 })   -> { band: 1 to 5, days: how many days in a row, date }
     calc.today()                                        the same for today's real date, with its Vraki date */
import { fileUrl } from "../lib/pages.js";
import "./i18n.js";
import "./core.js";
import "./calendar.js";
(function () {
  "use strict";
  const VW = window.VW;
  const FILES = { js: fileUrl("data/castle-mood.js"), css: fileUrl("data/castle-mood.css"), html: fileUrl("data/castle-mood.html") };
  const DAY = 86400000;
  const MAX_RUN = 60;   // days to look back for "days in a row"
  let calcP = null;

  function make(CM, epoch) {
    const cal = VW.calendar;
    const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const utc = (y, dayOfYear) => { const d = new Date(0); d.setUTCFullYear(y, 0, dayOfYear); return d; };

    // The Earth day that lines up with a Vraki date. February 29 is a second February 28 there, so in a leap year the
    // days from March 1 on sit one later.
    function earth(date) {
      const d = cal.addDays(date, 0);   // clamps a day the month doesn't have
      let doy = d.day;
      for (const [name, days] of cal.MONTHS) { if (name === d.month) break; doy += days; }
      const y = epoch[0] + (d.year - epoch[1]);
      return utc(y, leap(y) && doy >= 60 ? doy + 1 : doy);
    }
    function at(day) {
      const m = CM.mood(day);
      const date = { month: cal.MONTHS[m.vraki.month - 1][0], day: m.vraki.day, year: m.vraki.year };
      let days = 1;
      while (days < MAX_RUN && CM.mood(earth(cal.addDays(date, -days))).band === m.band) days++;
      return { band: m.band, days, date };
    }
    return { on: (date) => at(earth(date)), today: () => at(new Date(Math.floor(Date.now() / DAY) * DAY)) };
  }

  function load() {
    if (!calcP) {
      calcP = VW.loadOnce("CastleMood", FILES.js, FILES.css)
        .then((CM) => {
          const tag = document.createElement("div");   // never put on the page: only its calculator is used
          return CM.load(tag, FILES.html).then(() => {
            const root = tag.querySelector("[data-castle-mood-root]");
            VW.mood.calc = make(CM, (root.getAttribute("data-epoch") || "2019,1093").split(",").map(Number));
            return VW.mood.calc;
          });
        })
        .catch(() => { calcP = null; return null; });   // a later visit tries again
    }
    return calcP;
  }

  VW.mood = { load, calc: null };
})();
