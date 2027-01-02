/* Vraki West March site: the list of its pages and tools, and the address of each one.
   One source for the menus, the search, the build (src/pages/), llms.txt and the translations. It needs no browser, so the
   tools in tools/ read it too.
   Add a new .md file to the repo? Add a line for it below, [file, title, address], so it gets a page, shows up in the
   menus and is found by the search. An address that is out there is never changed: people have links to it.

   In a language other than English every address starts with the language: /ja/lore/races/. */
import cfg from "../../site.config.json" with { type: "json" };   // the site's address

const D = "D&D Campaign/";
const L = "World Lore/";

// role: "player" pages show for everyone; "dm" pages show only in DM mode (players get a warning).
export const groups = [
  { id: "start", title: "Start here", role: "player", docs: [
    ["README.md", "About this campaign", "about"],
    [D + "02 - Making an Adventurer.md", "Making an adventurer", "rules/making-an-adventurer"],
    [L + "01 - The World at a Glance.md", "The world at a glance", "lore/the-world-at-a-glance"],
    ["AI-DISCLOSURE.md", "AI disclosure", "ai-disclosure"],
    ["PRIVACY.md", "Privacy", "privacy"]
  ] },
  { id: "rules", title: "Player rules", role: "player", docs: [
    [D + "01 - Travel by Circles.md", "Travel by circles", "rules/travel-by-circles"],
    [D + "02 - Making an Adventurer.md", "Making an adventurer", "rules/making-an-adventurer"],
    [D + "03 - Soul Energy, Interfaces & Sigil Rings.md", "Soul energy & sigil rings", "rules/soul-energy"],
    [D + "04 - Nari Gels & Gear.md", "Nari gels & gear", "rules/nari-gels"],
    [D + "05 - Death, Revival & Debt.md", "Death, revival & debt", "rules/death-and-debt"],
    [D + "06 - Quest Board.md", "Quest board", "rules/quest-board"],
    [D + "11 - Fishing.md", "Fishing", "rules/fishing"],
    [D + "09 - Factions & Reputation.md", "Factions & reputation", "rules/factions"]
  ] },
  { id: "pregens", title: "Adventurers", role: "player", docs: [
    [D + "Adventurers/README.md", "All pre-made adventurers", "adventurers"],
    [D + "Adventurers/Harry Sanbi.md", "Harry Sanbi", "adventurers/harry"],
    [D + "Adventurers/Magi Blood Blue-Flower-Red-Bone.md", "Magi", "adventurers/magi"],
    [D + "Adventurers/Fernan Blood Blue-Flower-Red-Bone.md", "Fernan", "adventurers/fernan"],
    [D + "Adventurers/Hiromi High-Gandew Tough-Hammer.md", "Hiromi", "adventurers/hiromi"],
    [D + "Adventurers/Takeo Forway Tea-Drinkers.md", "Takeo", "adventurers/takeo"],
    [D + "Adventurers/July Forway Tea-Drinkers.md", "July", "adventurers/july"],
    [D + "Adventurers/Kaiana Forway Cliff-Jumper.md", "Kaiana", "adventurers/kaiana"],
    [D + "Adventurers/Morika Tolerideme.md", "Morika", "adventurers/morika"],
    [D + "Adventurers/Posaqui Sanbi.md", "Posaqui", "adventurers/posaqui"]
  ] },
  { id: "lore", title: "World lore", role: "player", docs: [
    [L + "README.md", "Lore index", "lore"],
    [L + "01 - The World at a Glance.md", "The world at a glance", "lore/the-world-at-a-glance"],
    [L + "02 - Time, Calendar & Units.md", "Time, calendar & units", "lore/time-and-calendar"],
    [L + "03 - Money, Prices & Economy.md", "Money, prices & economy", "lore/money-and-prices"],
    [L + "04 - Law, Treaties & Embassies.md", "Law, treaties & embassies", "lore/law-and-embassies"],
    [L + "05 - Adventurers, Guilds & Professions.md", "Adventurers, guilds & professions", "lore/adventurers-and-guilds"],
    [L + "06 - Races.md", "Races", "lore/races"],
    [L + "07 - Kingdoms.md", "Kingdoms", "lore/kingdoms"],
    [L + "08 - Cities.md", "Cities", "lore/cities"],
    [L + "09 - Lands, Ruins & Villages.md", "Lands, ruins & villages", "lore/lands-and-villages"],
    [L + "10 - Factions.md", "Factions", "lore/factions"],
    [L + "11 - Soul Energy & Interfaces.md", "Soul energy & interfaces", "lore/soul-energy"],
    [L + "12 - Nari Gels, Bombs & Stones.md", "Nari gels, bombs & stones", "lore/nari-gels"],
    [L + "13 - Beasts.md", "Beasts", "lore/beasts"],
    [L + "14 - Fauna & Flora.md", "Fauna & flora", "lore/fauna-and-flora"],
    [L + "15 - History.md", "History", "lore/history"],
    [L + "16 - Notable People.md", "Notable people", "lore/notable-people"],
    [L + "17 - Daily Life, Food & Festivals.md", "Daily life, food & festivals", "lore/daily-life"],
    [L + "18 - Places to Sleep.md", "Places to sleep", "lore/places-to-sleep"]
  ] },
  { id: "dm", title: "Running the game", role: "dm", docs: [
    [D + "README.md", "DM guide", "dm"],
    [D + "07 - Events & Encounters.md", "Events & encounters", "dm/events"],
    [D + "08 - Dangerous Places.md", "Dangerous places", "dm/dangerous-places"],
    [D + "10 - The Inside Job (Bandit Offer).md", "The Inside Job", "dm/inside-job"],
    [D + "Alpha One-Shot - Wagon Escort.md", "Alpha one-shot: wagon escort", "dm/wagon-escort"],
    [D + "DM Secrets.md", "DM secrets", "dm/secrets"]
  ] },
  { id: "stats", title: "Stat blocks", role: "dm", docs: [
    [D + "Stat Blocks/Beasts.md", "Beasts", "dm/beasts"],
    [D + "Stat Blocks/Fauna.md", "Fauna", "dm/fauna"],
    [D + "Stat Blocks/People.md", "People", "dm/people"]
  ] },
  { id: "more", title: "Maps & handouts", role: "player", docs: [
    ["Maps/README.md", "Maps", "map-notes"],
    ["Handouts/README.md", "Handouts guide", "handouts-guide"],
    ["site/README.md", "About this website", "about-this-website"],
    ["LICENSE.md", "License", "license"]
  ] }
];

// Every page once, with its role (a page listed in a DM group is DM-only).
/** @type {Record<string, { path: string, title: string, slug: string, role: string, group: string }>} */
export const docs = {};
groups.forEach((g) => g.docs.forEach(([path, title, slug]) => {
  if (!docs[path]) docs[path] = { path, title, slug, role: g.role, group: g.id };
}));
export const has = (path) => Object.prototype.hasOwnProperty.call(docs, path);
// The license stays in English: it's the legal text.
export const keptEnglish = (path) => path === "LICENSE.md";

// A page's Markdown as the website uses it. The badges under README.md's title are for GitHub: they would load pictures
// from another site, and their numbers aren't about the campaign.
export const siteText = (md) => md.replace(/\r\n?/g, "\n").replace(/^(?:\[!\[[^\]]*\]\([^)\s]*\/badges\/[^)\s]*\.svg\)\]\([^)\s]*\)[ \n]*)+/m, "");

// Folder links inside the Markdown point at these pages.
export const folders = {
  "D&D Campaign": D + "README.md", "World Lore": L + "README.md", "Maps": "Maps/README.md",
  "D&D Campaign/Adventurers": D + "Adventurers/README.md", "D&D Campaign/Stat Blocks": D + "Stat Blocks/Beasts.md",
  "site": "site/README.md"
};

/* ---------------- the tools ---------------- */
const N_ = (s) => s;   // marks text for translation (tools/i18n.js finds it)
// title: the page's name, also in the menu. order: its place in the menu (none: it has a link elsewhere). role: "dm" ones
// show only in DM mode. playerOnly: not in the DM's menu. lede: the line under its heading, which is also what search
// engines and link previews say about it.
/** @type {Record<string, { title: string, role: string, lede: string, order?: number, playerOnly?: boolean }>} */
export const tools = {
  "start-player": { title: N_("Player 101"), role: "player", order: 0, playerOnly: true,
    lede: N_("Six steps from never heard of it to sitting at the table with an adventurer. Each one takes a few minutes; open the links when you need the details.") },
  "start-dm": { title: N_("DM 101"), role: "dm", order: 0,
    lede: N_("Six steps to run your first session, and the loop you'll repeat before and after each one. Open the links when you need the details.") },
  "travel": { title: N_("Travel planner"), role: "dm", order: 1,
    lede: N_('Lay out a trip circle by circle, the way the <a href="#/t/map">travel map</a> draws it. Pick how many days each circle takes, roll the events the rules call for (or set them yourself), then run each shift: monsters, HP, initiative and notes.') },
  "party": { title: N_("Party"), role: "dm", order: 2,
    lede: N_("Everyone on tonight's expedition. HP and conditions here are the same ones the travel planner's fights use, so damage you deal there shows up here.") },
  "campaign": { title: N_("Campaign"), role: "dm", order: 3,
    lede: N_("The shared world: today's date, Bahyum's Castle Mood, the Inside Job Heat, faction reputation and the session log.") },
  "bestiary": { title: N_("Bestiary"), role: "dm", order: 4,
    lede: N_("Every stat block in the campaign: beasts, fauna and people.") },
  "tables": { title: N_("Random tables"), role: "dm", order: 5,
    lede: N_("Roll on the campaign's tables between sessions or at the table. Results stack up below until you clear them.") },
  "map": { title: N_("Travel map"), role: "player", order: 5,
    lede: N_("Count the circles between two places. Each circle is 1, 2 or 3 days of travel, and the DM picks which.") },
  "mine": { title: N_("My adventurers"), role: "player", order: 10, playerOnly: true,
    lede: N_("Track your character between and during sessions: HP, Soul Points, exhaustion, balls and revival debt. It saves in this browser as you type.") },
  "calculators": { title: N_("Calculators"), role: "player", order: 20,
    lede: N_("Quick math for balls, travel, deadlines, revival debt and soul energy, using this campaign's rules. Change any number and the answer updates.") },
  "handouts": { title: N_("Handouts"), role: "player",
    lede: N_("Printable props for the table: quest notices, wanted posters, a blood contract, badges and more. Print the whole set, or open one to show on screen.") },
  "trip-print": { title: N_("Print a trip"), role: "dm",
    lede: N_("A paper copy of this trip, so you can run it without the site. Use your browser's print window to print it or choose <b>Save as PDF</b>.") }
};

/* ---------------- addresses ---------------- */
export const BASE = (cfg.base || "").replace(/\/*$/, "/");   // "/" at the root of its own address
export const SITE = cfg.site + BASE;   // the whole address, with a slash at the end
export const LANGS = ["zh", "ja", "pt", "es", "ar", "ko"];   // the languages besides English, in the menu's order

const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
// A file of the site that isn't a page (a handout, a map, a copied data file), from its path in the repo.
export const fileUrl = (path) => BASE + enc(path);
// A page's address from its slug ("" is the home page): pageUrl("lore/races", "ja").
export const pageUrl = (slug, lang) => BASE + (lang && lang !== "en" ? lang + "/" : "") + (slug ? slug + "/" : "");
export const docUrl = (path, lang, heading) => pageUrl(docs[path].slug, lang) + (heading ? "#" + encodeURIComponent(heading) : "");
export const toolUrl = (id, lang) => pageUrl("tools/" + id, lang);

// Until the site moved to Astro it was one page and everything came after a #: "#/doc/World%20Lore/06%20-%20Races.md?h=wozefaries",
// "#/t/map", "#/search?q=blood". People have such links, and the translated texts still write them, so this gives the
// address the same page has now, or null for one that was never there.
export function fromHash(hash, lang) {
  // Split first, decode after: a search for "Q&A", "2d6+3" or "50%" keeps its &, + and %.
  const h = String(hash || "").replace(/^#/, "");
  if (h[0] !== "/") return null;
  const at = h.indexOf("?"), query = at < 0 ? "" : h.slice(at + 1);
  let path = at < 0 ? h : h.slice(0, at);
  try { path = decodeURIComponent(path); } catch (e) { /* a stray %: use the address as it is */ }
  path = path.replace(/^\/+|\/+$/g, "");
  if (!path) return pageUrl("", lang);
  if (path.startsWith("doc/")) return has(path.slice(4)) ? docUrl(path.slice(4), lang, new URLSearchParams(query).get("h")) : null;
  if (path.startsWith("t/")) return Object.prototype.hasOwnProperty.call(tools, path.slice(2)) ? toolUrl(path.slice(2), lang) + (query ? "?" + query : "") : null;
  return path === "search" ? pageUrl("search", lang) + (query ? "?" + query : "") : null;
}
