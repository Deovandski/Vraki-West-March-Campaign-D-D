/* SideDrawer: a page's side menu that, on narrow screens, becomes a drawer sliding in from the side behind a
   menu button, and on wide screens stays where it is. Reusable component. No libraries.
   It brings the phone menu up to the header-menu standard of Deo's sites (Deovandski/Deovandski-repo-template#23,
   after Deovandski/Deovandski#402's NavMenu): Esc closes it and puts focus back on the button; a press outside it,
   or following a link in it, closes it; it slides in unless reduced motion is on; in a right-to-left page it comes
   from the right. The drawer layout was one-off code in this site (issue #38); this is it pulled out.

   Usage:
     <button data-side-drawer-toggle="site-nav" aria-label="Open the menu">☰</button>
     <nav id="site-nav" class="side-drawer" data-side-drawer data-breakpoint="900px"> … links … </nav>
     <script src="site/js/side-drawer.js"></script>   (plus site/css/side-drawer.css)

   Data attributes:
     on the drawer: data-side-drawer, data-breakpoint (it's a drawer at this width and narrower; default 900px)
     on the button: data-side-drawer-toggle="<the drawer's id>" (it gets aria-controls and aria-expanded)

   While open: the drawer has .is-open, <html> has .side-drawer-open (it stops the page scrolling under it), and a
   backdrop (.side-drawer__backdrop) dims the page; pressing the backdrop closes it without pressing what's under it.
   Opening moves focus to the drawer's first link. Closed, the drawer is hidden from the Tab key and screen readers.
   Events on the drawer: "sidedrawer:open" and "sidedrawer:close". Script API: SideDrawer.open(el),
   SideDrawer.close(el, { focus }), SideDrawer.toggle(el), SideDrawer.mount(el).
   No scroll or resize listeners: one media-query listener per drawer follows the breakpoint.
   Theme it with --side-drawer-top (where it starts, under a sticky header), --side-drawer-width,
   --side-drawer-z and --side-drawer-backdrop. Works several times on a page. */
(function () {
  "use strict";
  const all = new Set();

  function mount(drawer) {
    if (drawer.sideDrawer) return drawer.sideDrawer;
    const id = drawer.id;
    const toggles = () => [...document.querySelectorAll('[data-side-drawer-toggle="' + id + '"]')];
    const mq = matchMedia("(max-width: " + (drawer.dataset.breakpoint || "900px") + ")");
    const backdrop = document.createElement("div");
    backdrop.className = "side-drawer__backdrop";
    backdrop.hidden = true;
    drawer.after(backdrop);
    toggles().forEach((b) => { b.setAttribute("aria-controls", id); b.setAttribute("aria-expanded", "false"); });

    const isOpen = () => drawer.classList.contains("is-open");
    function setMode() {
      drawer.classList.toggle("side-drawer--active", mq.matches);
      if (!mq.matches && isOpen()) close({ focus: false });
      // Closed drawer: out of the Tab order and the accessibility tree (visibility: hidden in the CSS does both).
    }
    function open() {
      if (!mq.matches || isOpen()) return;
      drawer.classList.add("is-open");
      backdrop.hidden = false;
      document.documentElement.classList.add("side-drawer-open");
      toggles().forEach((b) => b.setAttribute("aria-expanded", "true"));
      const first = drawer.querySelector("a[href], button, summary, [tabindex]:not([tabindex='-1'])");
      if (first) setTimeout(() => first.focus({ preventScroll: true }), 30);
      drawer.dispatchEvent(new CustomEvent("sidedrawer:open"));
    }
    function close(opts) {
      if (!isOpen()) return;
      const back = drawer.contains(document.activeElement) || (opts && opts.focus);
      drawer.classList.remove("is-open");
      backdrop.hidden = true;
      if (![...all].some((d) => d !== api && d.isOpen())) document.documentElement.classList.remove("side-drawer-open");
      toggles().forEach((b) => b.setAttribute("aria-expanded", "false"));
      if (back && !(opts && opts.focus === false)) { const b = toggles()[0]; if (b) b.focus({ preventScroll: true }); }
      drawer.dispatchEvent(new CustomEvent("sidedrawer:close"));
    }
    const toggle = () => (isOpen() ? close({ focus: true }) : open());

    document.addEventListener("click", (e) => {
      const t = e.target.closest("[data-side-drawer-toggle]");
      if (t && t.getAttribute("data-side-drawer-toggle") === id) { e.preventDefault(); toggle(); }
    });
    // A press on the backdrop closes it, and doesn't reach what's under it: it closes on the click itself (closing
    // on pointerdown would hide the backdrop before the click, which would then land on the page under it).
    backdrop.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); close({ focus: false }); });
    // Following a link in it closes it.
    drawer.addEventListener("click", (e) => { if (e.target.closest("a[href]")) close({ focus: false }); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) { close({ focus: true }); } });
    mq.addEventListener("change", setMode);
    setMode();
    const api = { open, close, toggle, isOpen, drawer };
    all.add(api);
    drawer.sideDrawer = api;
    return api;
  }

  const of = (el) => (el && (el.sideDrawer || mount(el)));
  window.SideDrawer = {
    mount, mountAll: (scope) => (scope || document).querySelectorAll("[data-side-drawer]").forEach((el) => mount(el)),
    open: (el) => of(el).open(), close: (el, opts) => of(el).close(opts), toggle: (el) => of(el).toggle()
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => window.SideDrawer.mountAll());
  else window.SideDrawer.mountAll();
})();
