/* For the tests (tools/test-*.js): runs one of the command-line tools of this folder as it is, but on a folder of its own.
   Whatever it writes or deletes in the repository happens in that folder instead, and it reads its own writing back.

     import { runTool, folder } from "./run-tool.js";
     const disk = folder({ "Maps/README.md": "| From | To |…" });       a folder with these files in it
     const { code, out } = runTool("world-map.js", ["sync"], disk);
     disk.read("Maps/README.md");

   data/ and i18n/.cache/ are downloaded, never committed: the tool finds there only what the folder has.
   The same goes for the folders named in { RUN_TOOL_ONLY: "i18n" }, the last option of runTool(). */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const HERE = process.env.RUN_TOOL_IN;

/* Inside the tool's own process (node --import): send its files to the folder. */
if (HERE) {
  const DOWNLOADED = ["data", path.join("i18n", ".cache"), ...(process.env.RUN_TOOL_ONLY || "").split(",").filter(Boolean)];
  const real = { ...fs };
  const inside = (p) => {
    if (typeof p !== "string") return null;
    const rel = path.relative(ROOT, path.resolve(p));
    return rel && !rel.startsWith("..") && !path.isAbsolute(rel) ? rel : null;
  };
  const write = (p) => { const rel = inside(p); return rel === null ? p : path.join(HERE, rel); };
  const read = (p) => {
    const rel = inside(p);
    if (rel === null) return p;
    const mine = path.join(HERE, rel);
    return real.existsSync(mine) || DOWNLOADED.some((d) => rel === d || rel.startsWith(d + path.sep)) ? mine : p;
  };
  for (const name of ["readFileSync", "existsSync", "statSync", "readdirSync"]) fs[name] = (p, ...more) => real[name](read(p), ...more);
  for (const name of ["rmSync", "mkdirSync"]) fs[name] = (p, ...more) => real[name](write(p), ...more);
  fs.unlinkSync = (p) => { if (real.existsSync(write(p))) real.unlinkSync(write(p)); };
  fs.writeFileSync = (p, ...more) => { const to = write(p); real.mkdirSync(path.dirname(to), { recursive: true }); real.writeFileSync(to, ...more); };
  fs.copyFileSync = (a, b) => { const to = write(b); real.mkdirSync(path.dirname(to), { recursive: true }); real.copyFileSync(read(a), to); };
}

const mine = [];
export function folder(files = {}) {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), "west-march-"));
  if (!mine.length) process.on("exit", () => mine.forEach((f) => fs.rmSync(f, { recursive: true, force: true })));
  mine.push(at);
  const disk = {
    at,
    has: (f) => fs.existsSync(path.join(at, f)),
    read: (f) => fs.readFileSync(path.join(at, f), "utf8"),
    json: (f) => JSON.parse(disk.read(f)),
    add(more) {
      for (const [f, data] of Object.entries(more)) {
        fs.mkdirSync(path.dirname(path.join(at, f)), { recursive: true });
        fs.writeFileSync(path.join(at, f), typeof data === "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data));
      }
      return disk;
    }
  };
  return disk.add(files);
}

export function runTool(name, args = [], disk = folder(), env = {}) {
  const r = spawnSync(process.execPath, ["--import", import.meta.url, path.join(ROOT, "tools", name), ...args], {
    encoding: "utf8", cwd: ROOT, env: { ...process.env, GITHUB_ACTIONS: "", NODE_TEST_CONTEXT: "", RUN_TOOL_IN: disk.at, ...env }
  });
  return { code: r.status, out: r.stdout + r.stderr, disk };
}
