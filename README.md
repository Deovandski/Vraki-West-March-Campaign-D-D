# Vraki West March Campaign D&D

[![The Vraki West March travel map: the world map with coloured circles along the roads and sea lanes between places](Maps/web/west-march-map-2400.jpg)](Maps)

## SPOILER WARNING!

This repo is a West Marches style D&D 5e campaign set in the world of the #HusbandOutWorld series. The World Lore summary and the DM files reveal secrets of the world, including some from unreleased story notes.

## 

### What is this?

A complete, self-contained campaign: a summary of the world's lore, rules for running an open-table West March, travel maps, quests, encounters, stat blocks and pre-generated adventurers. You don't need anything from the main #HusbandOutWorld repo to play.

The campaign takes place **in the world** of the light novels, but it is **not tied to their story**. The famous characters exist and might show up as NPCs or rumors, but the West March has its own adventures, set by default in the 1040s A.G.

### Use it as a website

Read everything and use the table tools at **[deovandski.github.io/Vraki-West-March-Campaign-D-D](https://deovandski.github.io/Vraki-West-March-Campaign-D-D/)**. It has a Player section and a DM section, search across the rules and lore, a dice tray, calculators, the travel map with zoom and a "how far is it?" route finder, a travel planner that counts the circles for you and lays out each trip circle by circle and shift by shift (with events, fights and HP), party and campaign trackers, and save files you can download and load again. It installs as an app on your phone and works offline at the table. [How the website works](site/README.md).

The site also comes in 中文, 日本語, Português, Español, العربية and 한국어: pick one under Settings (⚙) in the top bar. These are AI translations of the English, made ahead of time; English stays the original. [How the translations work](i18n/README.md).

### What is a West Marches campaign?

An open table! Instead of one fixed party, a pool of players schedule their own sessions, form whatever party shows up that day, and head out from a shared home base into a dangerous, persistent world. Whatever one party discovers, maps, kills, or pisses off stays that way for everyone else.

The Four Kingdoms were practically built for it: Forway's embassies already run a quest board, a ranking system from Pearl to Sapphire, revival services (for a fee, of course), and a decentralized army of adventurers deep in debt. Pick up a quest, sign the contract in blood, and try not to come back as Walking Flesh.

### Where do I start?

| Folder | What's inside |
|---|---|
| [World Lore](World%20Lore) | Summary of the world: calendar, money, laws, peoples, kingdoms, cities, factions, soul energy, nari gels, beasts, history, famous people, food and festivals |
| [D&D Campaign](D&D%20Campaign) | DM guide, travel by circles, character creation, soul energy rules, nari gels, revival debt, quest board, encounters, the bandits' "Inside Job" offer, dangerous places, factions, stat blocks, pre-gens, DM secrets |
| [Maps](Maps) | The West March travel map (circles along the roads and sea lanes), how many circles every route takes, and links to the world maps |
| [Handouts](Handouts) | Printable props: quest board, wanted posters, Forway News, blood contract, badge cards, Winga mail, Bahyum-meter sign, revival debt certificate, shop price list, expedition reports and a player reference card |
| [site](site) | The website: Player and DM sections, dice, calculators, the travel planner and trackers |

Players: read [The World at a Glance](World%20Lore/01%20-%20The%20World%20at%20a%20Glance.md) and [Making an Adventurer](D&D%20Campaign/02%20-%20Making%20an%20Adventurer.md).
DMs: start with the [DM Guide](D&D%20Campaign/README.md).

### Travel without math

No distances, no Egua speeds, no load percentages. The [travel map](Maps) has circles drawn along the roads and sea lanes connecting places; **each circle represents 1, 2 or 3 days of travel — the DM chooses**, to make a journey shorter or longer. Forway to Sanbi is 6 circles (6, 12 or 18 days), Forway to Flatland 7, Sanbi to Endlessfog 13 by sea, and Gandew to Sundeath 19 across the desert. The [Maps page](Maps#route-lengths) lists every route.

### What's AI-assisted here?

The world, its lore, characters and the Vraki font are human-made by Deovandski Skibinski Junior, and all the art is by the series' illustrators, Mitsukiven and Feiourm; there are no AI-generated images. Much of the West March writing (the World Lore summary, most rules, new stat blocks and the handouts) and the website were made with an AI assistant from that material. The [AI Disclosure](AI-DISCLOSURE.md) lists exactly what came from where, file by file.

### What is Vraki?

**Vraki** is the common tongue of this world, the script it's written in, and the name of this campaign. It started before the novels: in 2017, Deovandski made a small Windows app that reversed, shifted and restructured English until it read like a new language. That project became the writing system of #HusbandOutWorld and the Vraki typeface used on the handouts here. Try the converter in your browser, download the typeface and read how it began at **[Vraki, the starter project](https://deovandski.github.io/vraki-windows/)**.

### Want to learn more about the series?

Read the light novel and explore the lore at **[HusbandOutWorld.com](https://www.husbandoutworld.com)**. It starts with fewer spoilers, and a Behind The Scenes switch adds the author's full notes.

The originals (the novels, the full raw World Lore, every illustration, the spreadsheets and fonts) live in the main repo's [Legacy folder](https://github.com/Deovandski/HusbandOutWorld/tree/main/Legacy).

### Reusable components

Pieces of the website built to be reused here or in other projects (see [CLAUDE.md](CLAUDE.md)):

| Component | What it is | Files | Used on |
|---|---|---|---|
| MapViewer | Zoom-and-pan viewer for one big picture: drag, pinch, Ctrl + scroll, keyboard, full screen, and a sharper copy loaded when you zoom in. An optional SVG layer (markers, routes) moves and zooms with the picture. Set up from data attributes; no libraries. | [map-viewer.js](site/js/map-viewer.js), [map-viewer.css](site/css/map-viewer.css) | The Maps page; the travel map page when the world map can't load |
| CityView | A city, kingdom or village seen from above, in a dialog: the picture (zoom and pan, by MapViewer), its spots numbered on it and named in a list, and its ways out, which open the next place. A place can have more than one view (a mountain town from outside and from inside, a lighthouse up close, its embassy cut open, Sanbi Castle floor by floor), picked over the picture or reached through the doors it lists. Floors and rooms are listed with who may go there, and pressing one outlines it. Press a spot in either to find it in the other; the numbers come off for showing the picture at the table; a page can let its reader keep their own pins and notes on it (here, a DM), and they follow their spots when a picture is drawn again; a village that's only a spot in another place's view opens that one; a place with several kinds of picture (pixel art first) gets a menu. Anything with `data-city-view="forway"` opens it. **The views aren't kept here:** they're made in [Vraki Atlas](https://github.com/Deovandski/vraki-atlas), published by the lore site, and copied into `data/city-views/` by [city-views.js](tools/city-views.js) on every deploy. | [city-view.js](site/js/city-view.js), [city-view.css](site/css/city-view.css) | Travel map page |
| LayerMap *(from HusbandOutWorld)* | The world map, made by the HusbandOutWorld repo for this site (the lore site's own readers go to [Vraki Atlas](https://deovandski.github.io/vraki-atlas/) since 2026-12-26): layers to switch on and off, road circles with their numbers, places that open a panel, zoom. **Not kept here:** the Pages workflow copies `layer-map.js`, `layer-map.css` and the finished map (`world-map.html`) from www.husbandoutworld.com into `data/` on every deploy. Never edit them here; a new need is a new option in the HusbandOutWorld repo, so both sites stay the same. This site drives it through its hooks (`el.layerMap.tag("ringed", …)`, `.tag("marked", …)`, `.option("show-numbers", …)` and the `layer-map:open` and `layer-map:opened` events) and themes it with the `--layer-map-…` custom properties. | [layer-map.js](https://github.com/Deovandski/HusbandOutWorld/blob/main/site/js/layer-map.js), [layer-map.css](https://github.com/Deovandski/HusbandOutWorld/blob/main/site/css/layer-map.css) (in HusbandOutWorld) | Travel map page |
| SeasonMap *(from HusbandOutWorld)* | The world map in spring, fall, winter and under snow, and how one season turns into the next, as a see-through canvas that LayerMap lays over its picture (`el.layerMap.cover()`). It shows the season of the campaign's own date; the DM says how much snow there is. **Not kept here:** the Pages workflow copies `season-map.js`, `season-map.css` and the pictures in `data/seasons/` from www.husbandoutworld.com on every deploy. Never edit them here. | [season-map.js](https://github.com/Deovandski/HusbandOutWorld/blob/main/site/js/season-map.js), [season-map.css](https://github.com/Deovandski/HusbandOutWorld/blob/main/site/css/season-map.css) (in HusbandOutWorld) | Travel map page |
| Time Keeper *(from HusbandOutWorld)* | The lore site's pocket watch that tells the time in half timehunks: pressing it opens the Time Keeper's dial with the half timehunk it is right now lit up (by the device's clock), and the list of all sixteen. **Not kept here:** the Pages workflow copies `time-keeper.js`, `time-keeper.css` and the finished watch (`time-keeper.html`, and `time-keeper.<lang>.html` for zh, ja, pt, es, ar and ko) from www.husbandoutworld.com into `data/` on every deploy. Never edit them here; a new need is a new option in the HusbandOutWorld repo. [watch.js](site/js/watch.js) loads it once and moves it into the page's `data-watch-slot` (the component allows one per page, and this site swaps pages without reloading), turns the half timehunk names on the Time page into buttons (`data-time-keeper="Monnalow"`), and gives the travel planner's shifts a button that lights theirs. Themed with the `--time-keeper-…` custom properties. | [time-keeper.js](https://github.com/Deovandski/HusbandOutWorld/blob/main/site/js/time-keeper.js), [time-keeper.css](https://github.com/Deovandski/HusbandOutWorld/blob/main/site/css/time-keeper.css) (in HusbandOutWorld) | Time, Calendar & Units; Campaign; Travel planner |
| Today's Bahyum-meter *(from HusbandOutWorld)* | The lore site's calculator for the mood of Bahyum's castle: a real date to a Vraki date to one of five moods. **Not kept here:** the Pages workflow copies `castle-mood.js`, `castle-mood.css` and `castle-mood.html` from www.husbandoutworld.com into `data/` on every deploy. Never edit them here; a new need is a new option in the HusbandOutWorld repo. [mood.js](site/js/mood.js) asks it for the mood on any in-world date or today's real date (`VW.mood.load()`, `.on(date)`, `.today()`); the sign itself isn't shown, because it only shows today's real date. | [castle-mood.js](https://github.com/Deovandski/HusbandOutWorld/blob/main/site/js/castle-mood.js), [castle-mood.css](https://github.com/Deovandski/HusbandOutWorld/blob/main/site/css/castle-mood.css) (in HusbandOutWorld), [mood.js](site/js/mood.js) | The Campaign page |
| AutoLink | Turns every mention of a word or name in part of the page into a link as the page is drawn, including text that scripts add later (a MutationObserver). Leaves links, buttons, code and form fields alone. Set up from data attributes (`data-auto-link`, `data-auto-link-href`, `-new-tab`, `-watch`, `-skip`); no stylesheet needed. Here it links every #HusbandOutWorld to www.husbandoutworld.com, in the reader's language, without touching the Markdown or its translations. | [auto-link.js](site/js/auto-link.js) | Every page (`<main>`) |
| PhotoViewer | Every picture opens bigger when pressed (handouts, the reference card, pictures in pages), with its caption and its date when there is one; ‹ › between pictures. Keeps working as pages are drawn. Ported from Deovandski/Deovandski by way of HusbandOutWorld. | [photo-viewer.js](site/js/photo-viewer.js), [photo-viewer.css](site/css/photo-viewer.css), the `<dialog id="photo-viewer">` in [index.html](index.html) | The whole site |
| PWA helper | Makes a site an installable app that works offline: registers the service worker and runs an "Install as an app" button, the iPhone "Add to Home Screen" hint, an offline status line and "save these files for offline" buttons. Set up from data attributes; pair it with a service worker like [sw.js](sw.js) (adapted from Deovandski/Deovandski). | [pwa.js](site/js/pwa.js), [sw.js](sw.js), [manifest](site/manifest.webmanifest) | The whole site (offline status in the save menu, handouts, travel map; the Install app button is InstallApp) |
| LanguagePicker | A list of languages to choose from, each written in its own language and script (with `lang` and `dir` set), plus how complete each translation is. Arrow keys move between them. Saves the choice and reloads, or hands it to your own code through a `langpick` event. Set up from data attributes; no libraries. Written after the language menu in HusbandOutWorld's settings. | [lang-picker.js](site/js/lang-picker.js), [lang-picker.css](site/css/lang-picker.css) | Settings (⚙) in the top bar |
| Units | Shows distances in feet and miles or in meters and kilometers (`30 ft` → `9 m`, `1 mile` → `1.5 km`, the D&D metric convention), in English, Spanish, Portuguese, Japanese, Chinese, Korean or Arabic text, plus a picker to switch. Converts a part of the page and anything added to it later, and switching back restores the original text. Set up from data attributes; no libraries. | [units.js](site/js/units.js), [units.css](site/css/units.css) | Settings (⚙) in the top bar; every page and tool; the translated handouts |
| InstallApp | An **Install app** button that shows only when the browser can install the site right now; otherwise a one-line hint for Android (open it in Chrome: links from WhatsApp, Instagram or Gmail open in a viewer that can't install), iPhone/iPad (Share, then Add to Home Screen) or other browsers, and "You’re using the installed app" inside the app. Words from a data attribute, so translations reach it. Ported from Deovandski/Deovandski's InstallApp. | [install-app.js](site/js/install-app.js), [install-app.css](site/css/install-app.css) | Settings (⚙) in the top bar |
| SharePage | A **Share this page** button: the device's share sheet with the page's title and address as it is right now (query and hash included); without one it copies the address and says "Link copied. Paste it anywhere.", and if the clipboard is refused it shows the address. Can show only inside the installed app, which has no address bar. Saves and sends nothing. Words from a data attribute, so translations reach it. Ported from Deovandski/Deovandski's SharePage. | [share-page.js](site/js/share-page.js), [share-page.css](site/css/share-page.css) | Settings (⚙) › App, in the installed app |
| TerminalScreen | An old-school computer terminal (green on black, amber headings, scan lines, a blinking cursor) that types its lines out in about 2 seconds; click or any key shows it all, and reduced motion shows it at once. Always left to right. Set up from data attributes; no libraries. Ported from Deovandski-repo-template's TerminalScreen. | [terminal-screen.js](site/js/terminal-screen.js), [terminal-screen.css](site/css/terminal-screen.css) | Stats for nerds (Settings › DEBUG) |
| PixelLoader | A full-screen cover while the page loads: a pixel-art sprite (drawn from 32 × 32 shapes, no image file) or a spinning picture under a speech bubble. Lifts once the page is drawn and its fonts are in (never more than 8 s), at once on Back, and never shows without JavaScript; bobs, spins and blinks only without reduced motion. Set up from data attributes; no libraries. Ported from Deovandski/Deovandski's PixelLoader. | [pixel-loader.js](site/js/pixel-loader.js), [pixel-loader.css](site/css/pixel-loader.css) | Every visit to the site (the Forway emblem spins under "Please wait a sec") |
| SideDrawer | A page's side menu that becomes a drawer on narrow screens, behind a ☰ button: Esc closes it and puts focus back on the button, a press outside it or following a link closes it, rows are 44px, it slides in unless reduced motion is on, and comes from the right in a right-to-left page. Wide, it stays a normal sidebar. Set up from data attributes; no libraries, no scroll or resize listeners. Follows the header-menu standard of Deovandski-repo-template#23. | [side-drawer.js](site/js/side-drawer.js), [side-drawer.css](site/css/side-drawer.css) | The site menu on phones and small tablets |
| ShrugDeo *(from Deovandski-repo-template)* | Pixel Deo in his yellow robes and crown hat, shrugging: one inline SVG drawn from the same sprite as every pixel Deo (no image file), crisp at any size. He drops his arms and shrugs again every few seconds, and holds still with reduced motion. `VW.shrugDeo(label)`; theme with `--shrug-width`. | [site/js/shrug-deo.js](site/js/shrug-deo.js), [site/css/shrug-deo.css](site/css/shrug-deo.css) | The 404 page and a wrong route inside the site (both from [site/js/lost.js](site/js/lost.js)) |

### Spot something wrong, or want to make a change?

Create an issue or feel free to send a PR!

### Are you a D&D DM and want to run this campaign?

Go for it! If you host a game, let us know! Love to see pics!

Monetized videos, streams and social media posts about the series are welcome, and so are streams and 3D prints made from the source files: just credit us. Any other commercial use needs approval first. See [Permissions beyond the license](LICENSE.md#permissions-beyond-the-license).

### Are you an artist, illustrator, etc?

Feel free to peruse. If you have any questions, let us know. We’re open for collabs and crossposts!

### Are you a publisher?

Want to reach out to the author? We’re open to a copyright/trademark transfer for an Omnibus vol or other publishing ideas, including a new version through a ghostwriter. Reach out on [LinkedIn](https://www.linkedin.com/in/deovandski/) or email [Deovandski@outlook.com](mailto:Deovandski@outlook.com) for more info!

© Deovandski Skibinski Junior. *A Husband Out of This World* and *#HusbandOutWorld* are trademarks of Deovandski Skibinski Junior. Licensed under CC‑BY‑NC‑SA‑4.0, except the Vraki typeface and third-party files (see [LICENSE.md](LICENSE.md) for copyright, trademarks and fonts).
