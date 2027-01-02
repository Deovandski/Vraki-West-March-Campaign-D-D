/* AutoLink: turns every mention of a word or name in a part of the page into a link, as the page is drawn (issue #60).
   Built for "#HusbandOutWorld → www.husbandoutworld.com" so the Markdown and its translations don't each need the
   link written in (changing a sentence would send it back to English until the next translation batch).

   Usage (one rule per element; the element's own text and everything drawn into it later):
     <main data-auto-link="#HusbandOutWorld"
           data-auto-link-href="https://www.husbandoutworld.com/"
           data-auto-link-new-tab
           data-auto-link-watch
           data-auto-link-skip=".time-keeper">…</main>
     <script src="auto-link.js"></script>       (sets itself up on every [data-auto-link] on load)

   Options (data attributes):
     data-auto-link        the exact text to link (case matters; "#HusbandOutWorld" is a name)
     data-auto-link-href   where it goes
     data-auto-link-title  optional title (a tooltip) for the links
     data-auto-link-new-tab  open in a new tab (target="_blank" rel="noopener")
     data-auto-link-watch  keep linking text added later (a MutationObserver), for pages drawn by scripts
     data-auto-link-skip   more places to leave alone (a CSS selector), on top of links, buttons, code, form fields,
                           editable text and anything inside [data-no-auto-link]
   Script API: AutoLink.mount(el) (again after changing its options: it relinks with the new ones), AutoLink.mountAll(root).
   A mention already inside a link is left as it is. The links are plain <a> elements: they take the page's link styles,
   keyboard focus and screen readers' link handling, so the component needs no stylesheet. */
(function () {
  "use strict";
  const SKIP = "a, button, code, pre, kbd, samp, script, style, textarea, input, select, option, svg, [contenteditable], [data-no-auto-link]";

  // Where the links go: a web address, whole or on this site, and never a script ("javascript:…").
  function hrefOf(el) {
    const href = el.getAttribute("data-auto-link-href");
    if (!href) return "";
    try {
      const url = new URL(href, location.href);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch (e) { return ""; }
  }

  function linkText(el) {
    const text = el.getAttribute("data-auto-link");
    const href = hrefOf(el);
    if (!text || !href) return;
    const skip = SKIP + (el.getAttribute("data-auto-link-skip") ? ", " + el.getAttribute("data-auto-link-skip") : "");
    const title = el.getAttribute("data-auto-link-title");
    const newTab = el.hasAttribute("data-auto-link-new-tab");
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue.includes(text) && !(n.parentElement && n.parentElement.closest(skip)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const parts = n.nodeValue.split(text);
      const frag = document.createDocumentFragment();
      parts.forEach((part, i) => {
        if (part) frag.appendChild(document.createTextNode(part));
        if (i === parts.length - 1) return;
        const a = document.createElement("a");
        a.href = href;
        a.textContent = text;
        a.className = "auto-link";
        if (title) a.title = title;
        if (newTab) { a.target = "_blank"; a.rel = "noopener"; }
        frag.appendChild(a);
      });
      n.replaceWith(frag);
    });
  }

  function relink(el) {
    // Links this component made earlier keep up with a changed href (a language switch, say).
    const href = hrefOf(el);
    el.querySelectorAll("a.auto-link").forEach((a) => { if (href) a.href = href; });
    linkText(el);
  }

  function mount(el) {
    relink(el);
    if (el.hasAttribute("data-auto-link-watch") && !el.autoLinkObserver) {
      let queued = false;
      el.autoLinkObserver = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; linkText(el); });   // its own links don't match again
      });
      el.autoLinkObserver.observe(el, { childList: true, subtree: true, characterData: true });
    }
  }

  function mountAll(root) { (root || document).querySelectorAll("[data-auto-link]").forEach(mount); }

  window.AutoLink = { mount, mountAll };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mountAll());
  else mountAll();
})();
