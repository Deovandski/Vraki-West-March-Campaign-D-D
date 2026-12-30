/* The campaign's own picture of the travel map, in MapViewer (src/scripts/map-viewer.js): where its files are, what it says,
   and its HTML. The rules pages have it from the build, and the travel map page shows it until Vraki Atlas's map is in. */
import { fileUrl } from "./pages.js";

export const MAP = {
  src: fileUrl("Maps/web/west-march-map-2400.jpg"),
  hires: fileUrl("Maps/web/west-march-map-5000.jpg"),
  full: fileUrl("Maps/Vraki World Map - West March.png")
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// The viewer's own words: its buttons and its help. __ is the page's language (src/lib/i18n.js).
export const viewerText = (__) => ({
  zoomIn: __("Zoom in"), zoomOut: __("Zoom out"), reset: __("Show the whole map"), fullscreen: __("Full screen"),
  full: __("Open the full-size file"), help: __("Drag to move around. Pinch, or hold Ctrl and scroll, to zoom. Double-click to zoom in. Keyboard: + and − zoom, arrow keys move, 0 shows the whole map.")
});

export function mapFigure(__, label) {
  const name = label || __("The Vraki West March travel map: the world map with coloured circles along the roads and sea lanes between places");
  return `<figure class="map-viewer" data-map-viewer data-src="${MAP.src}" data-hires="${MAP.hires}" data-full="${MAP.full}" data-label="${esc(name)}" data-text="${esc(JSON.stringify(viewerText(__)))}"></figure>`;
}
