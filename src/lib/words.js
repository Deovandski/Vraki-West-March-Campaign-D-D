/* The build's side of the translations: every language's words, for the pages (src/pages/). They come from i18n/ through
   tools/i18n.js, which is loaded as it is and not bundled, because it finds the repo's files from its own place. */
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { create } from "./i18n.js";
import { LANGS, fromHash } from "./pages.js";

const tools = await import(/* @vite-ignore */ pathToFileURL(resolve(process.cwd(), "tools/i18n.js")).href);

// Every language with how much of it is translated: [{ code, name, english, html, dir, coverage }], English first.
export const languages = tools.languages();
export const ALL = ["en", ...LANGS];
// The ones offered to search engines and to a first visitor whose browser asks for them.
/** @type {{ code: string, html: string }[]} */
export const ready = languages.filter((l) => l.code === "en" || l.coverage >= tools.COVERAGE);
export const languageOf = (lang) => languages.find((l) => l.code === lang) || languages[0];

const ui = tools.uiStrings(), made = {};
// One language's words: { __, N_, tx, translateMd, meta, … } (src/lib/i18n.js).
export function words(lang) {
  if (!made[lang]) {
    const link = (hash) => fromHash(hash, lang);
    made[lang] = lang === "en" ? create({ link }) : create({ pack: tools.pack(lang, ui), docs: tools.loadAll(lang), link });
  }
  return made[lang];
}
