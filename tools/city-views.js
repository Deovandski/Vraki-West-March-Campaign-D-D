/* Copies the city views (a picture of every city, kingdom and village from above, with where its spots and ways out
   are, and the second views of some: a mountain from outside or inside, a lighthouse up close) from the lore site into data/city-views/, for the City views on the travel map page (site/js/city-view.js).

     node tools/city-views.js                      from https://www.husbandoutworld.com/data/city-views/
     node tools/city-views.js <address or folder>  from somewhere else, like a local build of the lore site
                                                   (<its _site>/data/city-views)

   They are made in Vraki Atlas (Deovandski/vraki-atlas, views/README.md explains the format), and HusbandOutWorld
   publishes them. Never edit them here: a street or a spot moves in Vraki Atlas.

   The Pages workflow runs this on every deploy. Nothing copied is ever run, and only what's expected is kept: ids of small
   letters, numbers and dashes, format 1, and real PNG or WebP pictures of a sensible size. A view that isn't whole is
   left out with a warning. When the lore site has none, there is no data/city-views/index.json, and the site doesn't
   offer City views. It never fails the build.

   It writes its own index.json: { format, default, types: [{ id, name, filter }], views: [{ id, files }],
   sides: [{ id, of, side, files }], bytes }. A side is a second view (sides/<id>.json there and here) of the place `of`. */
"use strict";
const fs = require("fs");
const path = require("path");

const FORMAT = 1;
const SIDES = ["outside", "inside", "lighthouse"];   // what a second view shows of its place
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_PICTURE = 8 * 1024 * 1024;
const AT_ONCE = 8;
const OUT = path.resolve(__dirname, "..", "data", "city-views");
const FROM = (process.argv[2] || "https://www.husbandoutworld.com/data/city-views/").replace(/\/*$/, "/");
const warn = (msg) => console.log((process.env.GITHUB_ACTIONS === "true" ? "::warning title=City views::" : "Warning: ") + msg);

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
const json = async (file) => { const data = await get(file); return { data, value: JSON.parse(data.toString("utf8")) }; };
const isPicture = (b) => b.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) ||
  (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP");
const isAt = (at, size) => Array.isArray(at) && at.length === 2 && at.every((n, i) => Number.isFinite(n) && n >= 0 && n <= size[i]);

// One view, { id, files: { path: bytes } }, or an error that says what's wrong with it. A second view is in the folder
// "sides/", and says which place it's of and what it shows.
async function view(id, types, folder) {
  const { data, value: v } = await json(`${folder}${id}.json`);
  if (v.id !== id) throw new Error("its id isn't its file name");
  if (v.format !== FORMAT) throw new Error(`format ${v.format}; this site reads format ${FORMAT}`);
  if (!Array.isArray(v.size) || v.size.length !== 2 || !v.size.every((n) => n > 0)) throw new Error("no size");
  if (folder && !(NAME.test(v.of) && SIDES.includes(v.side))) throw new Error(`a second view this site doesn't know, ${v.side} of ${v.of}`);
  if (![v.points, v.exits].every((list) => Array.isArray(list) && list.every((p) => isAt(p.at, v.size)))) throw new Error("a spot is outside the picture");
  const files = { [`${folder}${id}.json`]: data };
  for (const [type, pic] of Object.entries(v.pictures || {})) {
    if (!types.includes(type) || ![`${folder}${type}/${id}.png`, `${folder}${type}/${id}.webp`].includes(pic.file)) throw new Error(`an unknown picture, ${pic.file}`);
    const bytes = await get(pic.file);
    if (!isPicture(bytes) || bytes.length > MAX_PICTURE) throw new Error(`${pic.file} isn't a picture this site can use`);
    files[pic.file] = bytes;
  }
  if (Object.keys(files).length < 2) throw new Error("no picture");
  return folder ? { id, of: v.of, side: v.side, files } : { id, files };
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  let ids, sides, types;
  try {
    const index = (await json("index.json")).value;
    types = (await json("types.json")).value;
    if (index.format !== FORMAT) throw new Error(`format ${index.format}; this site reads format ${FORMAT}`);
    ids = index.views;
    sides = index.sides || [];   // the lore site had none at first
    if (!Array.isArray(sides) || !sides.every((x) => NAME.test(x))) { warn("the second views are left out: an id isn't small letters, numbers and dashes."); sides = []; }
    if (![ids, types.types.map((t) => t.id)].every((l) => l.length && l.every((x) => NAME.test(x)))) throw new Error("an id isn't small letters, numbers and dashes");
  } catch (e) {
    warn(`none this deploy, so the travel map page doesn't offer them (${e.message}).`);
    return;
  }
  const known = types.types.map((t) => t.id), whole = { "": [], "sides/": [] };
  const queue = [...ids.map((id) => [id, ""]), ...sides.map((id) => [id, "sides/"])];
  let bytes = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (queue.length) {
      const [id, folder] = queue.shift();
      try {
        const { files, ...is } = await view(id, known, folder);
        for (const [file, data] of Object.entries(files)) {
          fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
          fs.writeFileSync(path.join(OUT, file), data);
          bytes += data.length;
        }
        whole[folder].push({ ...is, files: Object.keys(files) });
      } catch (e) { warn(`${id} is left out: ${e.message}.`); }
    }
  }));
  if (!whole[""].length) return;
  Object.values(whole).forEach((list) => list.sort((a, b) => (a.id < b.id ? -1 : 1)));
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify({
    format: FORMAT, default: types.default, types: types.types.map(({ id, name, filter }) => ({ id, name, filter })), views: whole[""], sides: whole["sides/"], bytes
  }));
  console.log(`City views: ${whole[""].length} of ${ids.length} places, ${whole["sides/"].length} of ${sides.length} second views, ${(bytes / 1048576).toFixed(1)} MB.`);
})();
