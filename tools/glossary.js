#!/usr/bin/env node
/* Copies the glossaries and the translation rules that every project of #HusbandOutWorld shares into i18n/.cache/atlas/ (not committed, and not on the site):
   how each name is spelled in the languages of this site, and what is never translated.

     node tools/glossary.js                      from Vraki Atlas's main branch on GitHub
     node tools/glossary.js <address or folder>  from somewhere else, like <a clone of vraki-atlas>/translations
     node tools/glossary.js --if-missing         only when they aren't here yet (npm run build and npm run dev do this)

   They are Vraki Atlas's (Deovandski/vraki-atlas, translations/), shown at https://atlas.husbandoutworld.com/translations/.
   Never edit them here. The Pages workflow takes fresh ones on every deploy, and tools/i18n.js reads them.

   It is all or nothing, and without them the build stops: the names would be in English in the middle of a Japanese page,
   and the website that is already there is better than that. */
import fs from "node:fs";
import path from "node:path";

const FORMAT = 1;   // what tools/i18n.js can read
const LANGS = ["zh", "ja", "pt", "es", "ar", "ko"];   // change with LANGS in tools/i18n.js
const FILES = ["rules.json", "questions.json", ...LANGS.map((l) => `glossary/${l}.json`)];
const OUT = path.resolve(import.meta.dirname, "..", "i18n", ".cache", "atlas");
const args = process.argv.slice(2);
const FROM = (args.find((a) => !a.startsWith("--")) || "https://raw.githubusercontent.com/Deovandski/vraki-atlas/main/translations").replace(/\/*$/, "/");

// A file's text, from a folder or an address (three tries).
async function get(file) {
  if (!/^https?:/.test(FROM)) return fs.readFileSync(path.join(FROM, file), "utf8");
  for (let left = 2; ; left--) {
    try {
      const res = await fetch(FROM + file, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`${file}: ${res.status}`);
      return await res.text();
    } catch (e) {
      if (!left || /: 4\d\d$/.test(e.message)) throw e;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

if (!(args.includes("--if-missing") && FILES.every((f) => fs.existsSync(path.join(OUT, f))))) {
  try {
    const all = await Promise.all(FILES.map(async (f) => [f, await get(f)]));
    for (const [f, text] of all) {
      const { format } = JSON.parse(text);
      if (f !== "questions.json" && format !== FORMAT) throw new Error(`${f} has format ${format}, and tools/i18n.js reads format ${FORMAT}`);
    }
    for (const [f, text] of all) {
      fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true });
      fs.writeFileSync(path.join(OUT, f), text);
    }
    console.log(`The glossaries: ${LANGS.length} languages, from ${FROM}`);
  } catch (e) {
    console.error(`${process.env.GITHUB_ACTIONS === "true" ? "::error title=The glossaries::" : ""}Couldn't take the glossaries from Vraki Atlas (${e.message}).`);
    process.exit(1);
  }
}
