/* Copies the world map and the trip planner that every website of the project shares into data/vraki/, for the travel map
   page (src/scripts/map.js).

     node tools/shared-map.js                      from https://deovandski.github.io/vraki-atlas/
     node tools/shared-map.js <address or folder>  from somewhere else, like a local build of Vraki Atlas (<its _site>)

   They are Vraki Atlas's own map and planner (Deovandski/vraki-atlas, src/shared-map/), made into files at each of its
   builds. Never edit them here: a new need of this website is an option there.

   The Pages workflow runs this on every deploy. Vraki Atlas's map/index.json lists the files in groups by what needs them;
   GROUPS are the ones this website shows. It is all or nothing: when one file can't be fetched, or something doesn't fit,
   there is no data/vraki/ at all, and the travel map shows the campaign's own picture. It warns and never fails the build.

   data/vraki/ has map/ and data/ beside each other, as the script expects them, and an index.json of its own:
   { format, commit, save: the files that sw.js saves for reading without a connection, pictures: the others, which the
   page can save too, and their bytes }. */
import fs from "node:fs";
import path from "node:path";

const FORMAT = 1;   // what src/scripts/map.js can use
// saved: with the site, for the table with no signal. The others are saved when they are first seen.
const SAVED = ["map", "danger", "travel", "regions", "clock"];
const GROUPS = [...SAVED, "banners", "towns", "seasons"];
const LEFT_OUT = ["map/example.html", "map/index.json"];
const SAFE = /^(map|data)\/[A-Za-z0-9_/-]+\.(js|json|webp)$/;
const MOST = 5e6, AT_ONCE = 8;
const OUT = path.resolve(import.meta.dirname, "..", "data", "vraki");
const FROM = (process.argv[2] || "https://deovandski.github.io/vraki-atlas/").replace(/\/*$/, "/");

// A file's bytes, from a folder or an address (three tries).
async function get(file) {
  if (!/^https?:/.test(FROM)) return fs.readFileSync(path.join(FROM, file));
  for (let left = 2; ; left--) {
    try {
      const res = await fetch(FROM + file, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`${file}: ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (!left || /: 4\d\d$/.test(e.message)) throw e;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}
const isWebp = (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP";

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  const index = JSON.parse((await get("map/index.json")).toString("utf8"));
  if (index.format !== FORMAT) throw new Error(`it has format ${index.format}, and this site reads format ${FORMAT}`);
  const of = (group) => {
    if (!Array.isArray(index.files[group])) throw new Error(`the list has no group called ${group}`);
    return index.files[group].filter((f) => !LEFT_OUT.includes(f));
  };
  const all = new Map(GROUPS.flatMap(of).map((f) => [f, null]));
  const odd = [...all.keys()].filter((f) => !SAFE.test(f));
  if (odd.length) throw new Error(`a file with an odd name: ${odd.join(", ")}`);

  const queue = [...all.keys()];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (queue.length) { const f = queue.shift(); all.set(f, await get(f)); }
  }));
  for (const [f, data] of all) {
    if (data.length > MOST) throw new Error(`${f} is over ${MOST / 1e6} MB`);
    if (f.endsWith(".json")) JSON.parse(data.toString("utf8"));
    if (f.endsWith(".webp") && !isWebp(data)) throw new Error(`${f} isn't a WebP picture`);
    if (f.endsWith(".js")) for (const m of data.toString("utf8").matchAll(/["'`](\.{1,2}\/[\w./-]+\.js)["'`]/g)) {   // the parts it loads
      const part = path.posix.join(path.posix.dirname(f), m[1]);
      if (!all.has(part)) throw new Error(`${f} loads ${part}, which isn't in the list`);
    }
  }
  for (const f of ["map/vraki-map.js", "map/vraki-travel.js", "map/words.json", "data/map.json"]) if (!all.has(f)) throw new Error(`${f} is missing`);

  const pictures = [...all.keys()].filter((f) => !SAVED.some((g) => of(g).includes(f)));
  let bytes = 0;
  for (const [f, data] of all) {
    fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true });
    fs.writeFileSync(path.join(OUT, f), data);
    bytes += data.length;
  }
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify({ format: FORMAT, commit: (index.official || {}).commit, save: SAVED.flatMap(of), pictures, bytes: pictures.reduce((n, f) => n + all.get(f).length, 0) }));
  console.log(`The shared map: ${all.size} files, ${(bytes / 1048576).toFixed(1)} MB.`);
})().catch((e) => {
  fs.rmSync(OUT, { recursive: true, force: true });
  console.log((process.env.GITHUB_ACTIONS === "true" ? "::warning title=The shared map::" : "Warning: ") +
    `none this deploy, so the travel map shows the campaign's own picture (${e.message}).`);
});
