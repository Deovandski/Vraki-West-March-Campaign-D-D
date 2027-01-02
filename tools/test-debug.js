/* Stats for nerds (src/scripts/debug.js) on its real page: whatever the browser keeps to itself, no line stays "...". */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { openPage, settle } from "./fake-page.js";
import { runTool, folder } from "./run-tool.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const ATLAS = "i18n/.cache/atlas/";   // the glossaries, which the build has just fetched
const spellings = () => Object.fromEntries(["rules.json", "questions.json", ...["zh", "ja", "pt", "es", "ar", "ko"].map((l) => `glossary/${l}.json`)].map((f) => [ATLAS + f, fs.readFileSync(path.join(ROOT, ATLAS + f), "utf8")]));
/* stats.json as tools/stats.js writes it in GitHub Actions, for a repository that is public or private. */
function write(isPrivate) {
  const disk = folder({ ...spellings(), "event.json": { repository: { private: isPrivate }, head_commit: { message: "Roll the dice (#12)\n\nMore" } } });
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_PATH: path.join(disk.at, "event.json"), GITHUB_SHA: "abcdef1234567", GITHUB_REPOSITORY: "Someone/Example", GITHUB_REF_NAME: "a-branch" };
  const { code, out } = runTool("stats.js", [], disk, env);
  assert.equal(code, 0, out);
  return disk.json("dist/stats.json");
}
const stats = write(false);
globalThis.screen = { width: 1280, height: 800, colorDepth: 24 };
globalThis.isSecureContext = true;
await openPage("debug/", { entry: "debug", serve: { "stats.json": stats } });
for (let i = 0; i < 60 && [...document.querySelectorAll("[data-v]")].some((v) => v.textContent.trim() === "..."); i++) await settle(25);
const lines = Object.fromEntries([...document.querySelectorAll("[data-v]")].map((v) => [v.dataset.v, v.textContent.trim()]));

test("Every line says something", () => {
  assert.ok(Object.keys(lines).length > 60);
  assert.deepEqual(Object.entries(lines).filter(([, said]) => !said || said === "..." || /undefined|NaN|\[object/.test(said)), []);
});

test("What the browser knows, and what it doesn't share", () => {
  assert.equal(lines.path, "/debug/");
  assert.equal(lines.viewport, "1280×800");
  assert.match(lines.screen, /^1280×800 · 24-bit/);
  assert.equal(lines.battery, "n/a");
  assert.equal(lines.distances, "feet and miles (this language's default)");
});

test("What the build knew comes from stats.json", () => {
  assert.equal(lines.repo, "Someone/Example");
  assert.equal(lines.commit, "abcdef1 Roll the dice (#12)");
  assert.equal(lines.pr, "#12");
  assert.match(lines.pages, /^\d+ × 7 languages$/);
  assert.match(document.querySelector("[data-terminal-screen], .term, body").textContent, /ja Japanese/);
});

test("A private repository gives nothing away", () => {
  const code = JSON.stringify(write(true).code);
  for (const word of ["Someone", "abcdef1", "a-branch", "dice", "12"]) assert.ok(!code.includes(`"${word}`) && !code.includes(`${word}"`), word);
});
