// Renders handouts.html to a combined PDF and one JPEG per page, in English or in a translation.
// Usage (from the repo's folder): npm i --no-save playwright && npx playwright install chromium, then
//   node Handouts/source/render.mjs [outDir]                 English, into the Handouts folder (one level up)
//   node Handouts/source/render.mjs --lang ja [outDir]       the Japanese handouts, into Handouts/ja/ (same file names)
//   node Handouts/source/render.mjs --all                    every language that has handout translations (the Pages workflow)
//   node Handouts/source/render.mjs --segments               prints the text pieces to translate, as JSON (tools/i18n.js uses it)
// Output: <outDir>/Vraki West March - Handouts.pdf and <outDir>/images/NN-Name.jpg (150 dpi)
//
// Translations live in i18n/<lang>/Handouts/source/handouts.html.json (see i18n/README.md). Each piece is a
// run of text with its inline tags (a paragraph's words, a label, a heading), keyed by a hash of its English,
// using the same hash as src/lib/i18n.js. The Vraki-script lines (.vk) stay in Vraki. Untranslated pieces
// stay in English.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { hash, norm } from '../../src/lib/i18n.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = import.meta.dirname;
const ROOT = path.resolve(HERE, '..', '..');
// The two functions pieces() needs, written into the page.
const I18N = `window.pieceKey = (() => { const norm = ${norm}; const hash = ${hash}; return { hash, norm }; })();`;

// Runs in the page: finds the translatable pieces and, given translations, swaps them in.
function pieces(tr) {
  const { hash, norm } = window.pieceKey;
  const LETTER = /\p{L}/u;
  const inline = (n) => n.nodeType === 3 || (n.nodeType === 1 && !n.classList.contains('vk') &&
    /^inline/.test(getComputedStyle(n).display) && ![...n.querySelectorAll('*')].some((c) => !/^inline/.test(getComputedStyle(c).display)));
  const html = (nodes) => nodes.map((n) => (n.nodeType === 3 ? n.textContent.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : n.outerHTML)).join('');
  const found = [];
  (function walk(el) {
    if (el.nodeType !== 1 || /^(SCRIPT|STYLE|SVG|svg)$/.test(el.tagName) || el.classList.contains('vk')) return;
    let run = [];
    const flush = () => {
      const en = norm(html(run));
      if (en && LETTER.test(run.map((n) => n.textContent).join(''))) found.push({ en, nodes: run });
      run = [];
    };
    [...el.childNodes].forEach((n) => {
      if (inline(n)) run.push(n);
      else { flush(); walk(n); }
    });
    flush();
  })(document.body);
  if (tr) found.forEach(({ en, nodes }) => {
    const t = tr[hash(en)];
    if (!t) return;
    const tpl = document.createElement('template');
    tpl.innerHTML = t;
    const first = nodes[0];
    first.parentNode.insertBefore(tpl.content, first);
    nodes.forEach((n) => n.remove());
  });
  return found.map((f) => f.en);
}

const langsWithHandouts = () => fs.readdirSync(path.join(ROOT, 'i18n')).filter((l) => /^[a-z]{2}$/.test(l) &&
  fs.existsSync(path.join(ROOT, 'i18n', l, 'Handouts', 'source', 'handouts.html.json')));

async function render(browser, lang, out) {
  fs.mkdirSync(path.join(out, 'images'), { recursive: true });
  const page = await browser.newPage({ viewport: { width: 900, height: 1100 }, deviceScaleFactor: 150 / 96 });
  await page.goto('file://' + path.resolve(HERE, 'handouts.html'));
  await page.addScriptTag({ content: I18N });
  // File names come from the English footers, so every language uses the same ones.
  const ids = await page.$$eval('section.page', (s) => s.map((e) => e.id));
  const names = await page.$$eval('section.page .foot span:first-child', (s) => s.map((e) => e.textContent.split('·').slice(1).join('·').trim()));
  if (lang && lang !== 'en') {
    const store = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', lang, 'Handouts', 'source', 'handouts.html.json'), 'utf8'));
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', lang, 'meta.json'), 'utf8'));
    const tr = Object.fromEntries(Object.entries(store).filter(([, v]) => v && v.t).map(([h, v]) => [h, v.t]));
    await page.evaluate(pieces, tr);
    // Distances in the language's own units (meta.json "units": "metric"): "20-ft cloud" -> "6 m" (src/scripts/units.js).
    if (meta.units === 'metric') {
      await page.addScriptTag({ path: path.join(ROOT, 'src', 'scripts', 'units.js') });
      await page.evaluate((m) => {
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          if (n.parentElement.closest('.vk, script, style')) continue;
          const t = window.Units.convert(n.nodeValue, { lang: m.code, locale: m.locale });
          if (t !== n.nodeValue) n.nodeValue = t;
        }
      }, Object.assign({ code: lang }, meta));
    }
    await page.evaluate((m) => {
      document.documentElement.lang = m.html_lang || 'en';
      document.documentElement.dir = m.dir || 'ltr';
      // Chinese, Japanese, Korean and Arabic letters aren't in the handouts' fonts: add fallbacks after them.
      const fb = { zh: '"Noto Serif CJK SC", "Noto Sans CJK SC"', ja: '"Noto Serif CJK JP", "Noto Sans CJK JP"', ko: '"Noto Serif CJK KR", "Noto Sans CJK KR"', ar: '"Noto Naskh Arabic", "Noto Sans Arabic", "DejaVu Sans"' }[m.code];
      if (fb) {
        const s = document.createElement('style');
        s.textContent = `:root { --head: "TeX Gyre Bonum", ${fb}, serif; --body: "TeX Gyre Pagella", ${fb}, serif; --hand: "TeX Gyre Chorus", ${fb}, cursive; }`;
        document.head.appendChild(s);
      }
    }, Object.assign({ code: lang }, meta));
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  for (let i = 0; i < ids.length; i++) {
    const slug = names[i].replace(/^Handout\s*/, '').replace(/['’()]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
    await (await page.$('#' + ids[i])).screenshot({ path: path.join(out, 'images', slug + '.jpg'), type: 'jpeg', quality: 85 });
  }
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: path.join(out, 'Vraki West March - Handouts.pdf'), width: '8.5in', height: '11in', printBackground: true, preferCSSPageSize: true });
  await page.close();
  console.error('rendered', ids.length, 'pages', lang ? '(' + lang + ')' : '', 'to', path.relative(ROOT, out) || '.');
}

(async () => {
  const a = process.argv.slice(2);
  const browser = await chromium.launch();
  try {
    if (a.includes('--segments')) {
      const page = await browser.newPage();
      await page.goto('file://' + path.resolve(HERE, 'handouts.html'));
      await page.addScriptTag({ content: I18N });
      process.stdout.write(JSON.stringify(await page.evaluate(pieces, null)));
      return;
    }
    const li = a.indexOf('--lang');
    const rest = a.filter((x, i) => !x.startsWith('--') && i !== li + 1);
    if (a.includes('--all')) {
      for (const l of langsWithHandouts()) await render(browser, l, path.join(ROOT, 'Handouts', l));
    } else if (li >= 0) {
      const l = a[li + 1];
      await render(browser, l, rest[0] || path.join(ROOT, 'Handouts', l));
    } else {
      await render(browser, 'en', rest[0] || path.resolve(HERE, '..'));
    }
  } finally { await browser.close(); }
})();
