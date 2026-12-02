/* SharePage: a "Share this page" button. It opens the device's share sheet with the page's title and address
   (navigator.share), and where there is none (most desktop browsers) it copies the address instead and says so;
   if the clipboard is refused too, it shows the address. Reusable component. No libraries.
   Ported from Deovandski/Deovandski's src/components/reusable/SharePage.astro (#452, PR #453); issue #40 here.
   Built for Settings › App: an installed app has no address bar, so this is the way to pass a page on. The address
   is the page as it is right now, query and hash included (?lang=, #/doc/…), so whatever it shows goes with it.

   Usage (it builds itself inside the element):
     <div class="share-page" data-share-page data-when="installed"></div>
     <script src="site/js/share-page.js"></script>   (plus site/css/share-page.css)

   Elements present when the page has loaded are set up by themselves; set up later ones (or set up after changing
   data-text) with SharePage.mount(el) or SharePage.mountAll(container).

   Data attributes:
     data-when   "always" (default) or "installed": only inside the installed app (display-mode: standalone, or
                 iOS's home-screen app); it follows the display mode if that changes
     data-text   optional JSON with its words in another language: {"share", "copied", "failed"}; failed has a
                 {url} slot. Any left out stay in English (see T below)

   Nothing is saved or sent: the share sheet or the clipboard is the browser's own, and only when the button is
   pressed. Closing the share sheet says nothing. A real button; the line under it is read out when it changes
   (aria-live). No motion. Theme it with --share-accent (the outline and text) and --share-muted (the line under
   it). Works several times on a page. */
(function () {
  "use strict";
  const T = {
    share: "Share this page",
    copied: "Link copied. Paste it anywhere.",
    failed: "Couldn’t share it here. The address is {url}"
  };
  const MQ = matchMedia("(display-mode: standalone)");
  const standalone = () => MQ.matches || navigator.standalone === true;
  const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 3 2.9s3-1.3 3-2.9-1.3-2.9-3-2.9Z"/></svg>';

  function mount(root) {
    let given = {};
    try { given = root.dataset.text ? JSON.parse(root.dataset.text) : {}; } catch (e) { given = {}; }
    const words = Object.assign({}, T, given);
    root.classList.add("share-page");
    root.innerHTML = `<button type="button" class="share-page__btn">${ICON}<span></span></button><p class="share-page__note" aria-live="polite"></p>`;
    const btn = root.querySelector(".share-page__btn");
    const note = root.querySelector(".share-page__note");
    btn.querySelector("span").textContent = words.share;
    const show = () => { if (root.dataset.when === "installed") root.hidden = !standalone(); };
    if (!root.sharePage && root.dataset.when === "installed") MQ.addEventListener("change", () => root.sharePage && root.sharePage.show());
    btn.addEventListener("click", async () => {
      note.textContent = "";
      const url = location.href;
      const data = { title: document.title, url };
      if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
        try {
          await navigator.share(data);
          return;
        } catch (e) {
          if (e && e.name === "AbortError") return; // closed the share sheet: nothing to say
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        note.textContent = words.copied;
      } catch (e) {
        note.textContent = words.failed.replace("{url}", url);
      }
    });
    root.sharePage = { show };
    root.dataset.sharePageReady = "";
    show();
    return root.sharePage;
  }
  const mountAll = (scope) => (scope || document).querySelectorAll("[data-share-page]").forEach((el) => mount(el));
  window.SharePage = { mount, mountAll };
  const auto = () => document.querySelectorAll("[data-share-page]:not([data-share-page-ready])").forEach((el) => mount(el));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auto); else auto();
})();
