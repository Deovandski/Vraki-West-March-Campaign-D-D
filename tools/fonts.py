"""Makes the website's fonts small: the TeX Gyre originals (tools/fonts/source/*.otf, about 140 KB each) become WOFF2
files cut down to the characters the site's text uses (public/site/fonts/vwm-*.woff2, a fraction of the size), with the
same unicode-range in src/styles/site.css, so a browser only downloads them for text that needs them.
Issue #38 (a performance review of Deo's sites). Run it again only if the site starts using new characters:
    pip install fonttools brotli
    python3 tools/fonts.py
The GUST Font License asks that changed fonts get new names, so the files and the fonts' own names start with
"VWM" (Vraki West March); see public/site/fonts/README.md."""
import os
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tools", "fonts", "source")
OUT = os.path.join(ROOT, "public", "site", "fonts")
# Latin with accents (English, Portuguese, Spanish), punctuation, arrows, fractions, ≤ ≥ −. Keep in step with
# the unicode-range in src/styles/site.css.
UNICODES = "U+0000-017F,U+2000-206F,U+20AC,U+2150-218F,U+2190-21FF,U+2212,U+2264-2265"
FILES = {
    "texgyreschola-regular.otf": "vwm-schola-regular.woff2",
    "texgyreschola-bold.otf": "vwm-schola-bold.woff2",
    "texgyreschola-italic.otf": "vwm-schola-italic.woff2",
    "texgyreheroscn-regular.otf": "vwm-heroscn-regular.woff2",
    "texgyreheroscn-bold.otf": "vwm-heroscn-bold.woff2",
}

opts = subset.Options()
opts.flavor = "woff2"
opts.layout_features = ["*"]
opts.name_IDs = ["*"]
opts.notdef_outline = True
for src, dst in FILES.items():
    font = TTFont(os.path.join(SRC, src))
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=subset.parse_unicodes(UNICODES))
    sub.subset(font)
    # New names, as the license asks: "TeX Gyre Schola" -> "VWM Schola" (family, full and PostScript names).
    for rec in font["name"].names:
        if rec.nameID in (1, 3, 4, 6, 16, 18, 21):
            text = rec.toUnicode()
            text = text.replace("TeX Gyre ", "VWM ").replace("TeXGyre", "VWM").replace("texgyre", "vwm")
            rec.string = text
    font.flavor = "woff2"
    font.save(os.path.join(OUT, dst))
    print(f"{dst}: {os.path.getsize(os.path.join(SRC, src)) // 1024} KB -> {os.path.getsize(os.path.join(OUT, dst)) // 1024} KB")
