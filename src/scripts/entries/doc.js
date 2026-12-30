/* A rules or lore page: the travel map in it, the Time Keeper, and the heading a link points at. */
import "../app.js";
import "../map-viewer.js";
import "../watch.js";
const { app, watch } = window.VW;
app.start();
const main = document.getElementById("main");
if (main.querySelector("[data-watch-slot]")) watch.place(main);
function flash() {
  let id = location.hash.slice(1);
  try { id = decodeURIComponent(id); } catch (e) { /* as it is */ }
  const el = id && main.querySelector("#" + CSS.escape(id));
  if (el) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
}
flash();
window.addEventListener("hashchange", flash);
