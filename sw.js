// Service worker: makes the Vraki West March site work as an installed app, with no signal at the table.
// Adapted from Deovandski/Deovandski's public/sw.js (PR #160): same network-first-with-4-seconds rule
// and hands off other websites.
//
// Saved when the worker installs (about 4 MB, 1.5 MB to download):
//   - the start page, and every page, stylesheet and script that site/offline.json lists (the build writes it,
//     src/integrations/repo-files.js), so all the rules, the lore and the tools open offline, even ones never opened;
//   - site/docs.json, the rules' own text, which the search and the tools read;
//   - the manifest, the app icons and the travel map at normal zoom (Maps/web/west-march-map-2400.jpg);
//   - Vraki Atlas's world map and trip planner (data/vraki/, tools/shared-map.js), without their pictures, and the lore
//     site's circles, travel rules and Time Keeper (issues #44 and #58), if the deploy could copy them.
// The language in use: the page asks for its pages and its words (site/i18n/<lang>.js and <lang>.docs.js) to be saved
// once the worker is in control (src/scripts/app.js).
// Saved when you use them: any page you open, and pictures you look at (handouts, the sharper map when you zoom, the towns
// and the seasons on the world map), up to MAX_SAVE each. Never saved: bigger files (the 34 MB print map) and anything
// from other websites. The page can also ask it to save a list of files (see src/scripts/pwa.js).
//
// How it answers:
//   - pages, Markdown files, the manifest, site/i18n/ and data/: network first, always asking the server
//     (cache: 'no-cache', so the browser's own copy is never used without checking; unchanged files cost a quick
//     "not modified"). With no answer in 4 seconds, or no signal, the saved copy. Their names don't change between
//     deploys, so saved-first would show the old page for a whole visit after a deploy (issue #30, after
//     Deovandski/Deovandski#220).
//   - _astro/ (the site's own scripts, styles and fonts): the saved copy at once. Their names change with what's in them.
//   - pictures: the saved copy at once, refreshed in the background (they rarely change, and an old picture for one
//     view does no harm).
//
// VERSION: the Pages workflow writes the commit into it on every deploy, so each deploy saves a fresh set
// and throws away the old one. Change it by hand only to force that.
const VERSION = '__BUILD__';
const PREFIX = 'vraki-west-march-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL(self.registration.scope);
const HOME = SCOPE.href;
const EXTRA = [
  'site/docs.json',
  'site/manifest.webmanifest',
  'site/icons/icon-192.png',
  'site/icons/icon-512.png',
  'site/icons/icon-maskable-512.png',
  'site/icons/apple-touch-icon.png',
  'Maps/web/west-march-map-2400.jpg',
  'Handouts/source/assets/forway-emblem.png',   // the loading cover's
  // The lore site's road circles (issue #44), travel rules, and where the map's places lead in the World Lore: copied at
  // deploy, so they may be missing, and a missing one doesn't stop the install. The map itself is in MAP_LIST, below.
  'data/world-map.json',
  'data/travel.json',
  'data/map-words.json',
  // The lore site's Time Keeper (issue #58), also copied at deploy: the component, and the watch in each language.
  'data/time-keeper.js',
  'data/time-keeper.css',
  'data/time-keeper.html',
  ...['zh', 'ja', 'pt', 'es', 'ar', 'ko'].map((l) => `data/time-keeper.${l}.html`),
  // The lore site's Today's Bahyum-meter, also copied at deploy: the calculator behind the Campaign page's mood.
  'data/castle-mood.js',
  'data/castle-mood.css',
  'data/castle-mood.html',
  // Which city views there are (tools/city-views.js), also copied at deploy. The views themselves are saved as they're
  // opened, or all at once from the travel map page.
  'data/city-views/index.json',
  'site/city-pins-first.json',   // where the first pictures had their spots, for a DM's oldest pins
].map((p) => new URL(p, SCOPE).href);
// Vraki Atlas's map and planner, also copied at deploy: the list says which of their files to save (tools/shared-map.js).
const MAP_FOLDER = new URL('data/vraki/', SCOPE).href;
const MAP_LIST = MAP_FOLDER + 'index.json';
const MAX_SAVE = 6 * 1024 * 1024; // pictures bigger than this are never saved
const WAIT = 4000;

const inScope = (url) => url.origin === SCOPE.origin && url.href.startsWith(SCOPE.href);

const FILES = new URL('site/offline.json', SCOPE).href;   // { assets: [addresses], pages: { en: [addresses], ja: … } }
const ASTRO = SCOPE.pathname + '_astro/';
const LANGS = ['zh', 'ja', 'pt', 'es', 'ar', 'ko'];
const get = (address) => new Request(address, { cache: 'no-cache' });

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const res = await fetch(get(FILES));
    if (!res.ok) throw new Error('Could not load the list of files to save.');
    const list = await res.json();
    // The site must be complete: its scripts and styles, and the start page.
    await cache.addAll([HOME, ...list.assets].map(get));
    const more = new Set([...EXTRA, ...list.pages.en.map((p) => new URL(p, SCOPE).href)]);
    more.delete(HOME);
    try {
      const map = await fetch(get(MAP_LIST));
      if (map.ok) for (const f of (await map.json()).save) more.add(MAP_FOLDER + f);
    } catch (e) { /* no map this deploy: the page shows the campaign's own picture */ }
    await Promise.allSettled([...more].map((f) => cache.add(get(f))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

const keyOf = (url) => url.origin + url.pathname; // no ?query or #hash

// Always asks the server. A request can't be copied with new options when it's a page visit (mode
// "navigate"), so it fetches the address instead; same site only, so the cookies rule doesn't matter.
// A page that moved, to its address with a slash or to another website, comes back as a "go there" that the browser
// follows by itself ('manual'): it refuses a page that the worker fetched through such a hop.
const fresh = (request) => fetch(request.url, { cache: 'no-cache', credentials: 'same-origin', redirect: request.mode === 'navigate' ? 'manual' : 'follow' });

async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  const network = fresh(request).then((res) => {
    if (res.ok && !res.redirected) cache.put(key, res.clone());
    return res;
  });
  const timeout = new Promise((resolve) => setTimeout(resolve, WAIT));
  try {
    const res = await Promise.race([network, timeout]);
    if (res) return res;
  } catch (e) { /* no signal: use the saved copy */ }
  return (await cache.match(key)) || network;
}

function small(res) {
  const n = parseInt(res.headers.get('content-length') || '0', 10);
  return n > 0 && n <= MAX_SAVE;
}

// The world map fetches some of its pictures from its script, so the browser doesn't call those pictures.
const isPicture = (request) => request.destination === 'image' || /\.webp$/i.test(new URL(request.url).pathname);

// A page of the site. Its address ends in a slash; GitHub sends one without it on to the one with it.
async function page(request, url) {
  const key = url.origin + url.pathname.replace(/index\.html$/, '');
  try {
    return await networkFirst(request, key);
  } catch (e) {
    if (!key.endsWith('/') && await caches.match(key + '/')) return Response.redirect(key + '/' + url.search, 302);
    // Not saved in the reader's language: the English page, at the address they asked for.
    const path = url.pathname.slice(SCOPE.pathname.length), lang = path.split('/')[0];
    const english = LANGS.includes(lang) && await caches.match(HOME + path.slice(lang.length + 1));
    if (english) return english;
    throw e;
  }
}

async function savedFirst(request, key, event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  const refresh = fetch(request).then((res) => {
    if (res.ok && (!isPicture(request) || small(res))) cache.put(key, res.clone());
    return res;
  });
  if (saved) {
    event.waitUntil(refresh.catch(() => {}));
    return saved;
  }
  return refresh;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!inScope(url)) return; // other websites: hands off

  if (request.mode === 'navigate') {
    // Other files opened in a tab (the PDF, the print map) aren't saved.
    if (/(\/|\/[^./]+|\.html)$/.test(url.pathname)) event.respondWith(page(request, url));
    else event.respondWith(fetch(request).catch(async () => (await caches.match(keyOf(url))) || Response.error()));
    return;
  }
  const key = keyOf(url);
  // A name with the file's own fingerprint in it: what's saved is right for good.
  if (url.pathname.startsWith(ASTRO)) {
    event.respondWith(caches.match(key).then((saved) => saved || networkFirst(request, key)));
    return;
  }
  // The site's own text and code: always the latest deploy when there's a signal.
  if (['style', 'script', 'manifest'].includes(request.destination) || /\.(md|js|css|json|webmanifest|html)$/i.test(url.pathname)) {
    event.respondWith(networkFirst(request, key));
    return;
  }
  if (request.destination === 'font' || isPicture(request) || EXTRA.includes(key)) {
    event.respondWith(savedFirst(request, key, event));
  }
});

// The page can ask for files to be saved: postMessage({ type: 'save', urls: [...] }) over a MessageChannel.
// It answers { saved, failed } through the channel's port.
self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type !== 'save' || !Array.isArray(d.urls)) return;
  const port = event.ports && event.ports[0];
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    let saved = 0, failed = 0;
    for (const u of d.urls) {
      const url = new URL(u, SCOPE);
      if (!inScope(url)) { failed++; continue; }
      try {
        if (await cache.match(keyOf(url))) { saved++; continue; }
        const res = await fetch(url.href, { cache: 'no-cache' });
        if (!res.ok) throw new Error(res.status);
        await cache.put(keyOf(url), res);
        saved++;
      } catch (e) { failed++; }
    }
    if (port) port.postMessage({ saved, failed });
  })());
});
