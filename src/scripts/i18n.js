/* The page's language and what every script needs from src/lib/: VW.i18n (its words) and VW.parse (reading the rules).
   The language is the page's own (/ja/lore/races/ is Japanese). Its words come from site/i18n/<lang>.js, which the page
   loads in <head> (window.VW_I18N; src/layouts/Base.astro), and the translated rules from site/i18n/<lang>.docs.js the
   first time a tool needs them. */
import { create } from "../lib/i18n.js";
import * as parse from "../lib/parse.js";
import { fileUrl, fromHash } from "../lib/pages.js";

const VW = (window.VW = window.VW || {});
const pack = window.VW_I18N && typeof window.VW_I18N === "object" ? window.VW_I18N : null;
const lang = pack ? pack.lang : "en";

VW.parse = parse;
VW.i18n = create({
  pack,
  link: (hash) => fromHash(hash, lang),
  load: () => new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = fileUrl("site/i18n/" + lang + ".docs.js");
    s.onload = () => resolve(window.VW_I18N_DOCS || {});
    s.onerror = () => resolve({});
    document.head.appendChild(s);
  })
});
