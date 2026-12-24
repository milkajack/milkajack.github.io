(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)");

  // Theme
  const sw = $(".theme");
  const setTheme = t => {
    root.dataset.theme = t; sw.setAttribute("aria-checked", t === "dark");
    $('meta[name="theme-color"]').content = t === "dark" ? "#0b0b0c" : "#fdfdfd";
  };
  setTheme(root.dataset.theme);
  sw.addEventListener("click", () => {
    const t = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", t); } catch (_) {}
    document.startViewTransition && !still.matches ? document.startViewTransition(() => setTheme(t)) : setTheme(t);
  });

  // Availability, based on Warsaw time
  const st = $(".status");
  if (st) {
    const [from, to] = st.dataset.hours.split("-").map(Number);
    const tick = () => {
      const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit" }).format(new Date());
      const h = parseInt(time, 10), on = h >= from && h < to;
      st.classList.toggle("on", on);
      $("[data-state]", st).textContent = on ? "Online now" : "Offline, open for projects";
      $("[data-clock]", st).textContent = time + " in Warsaw";
    };
    tick(); setInterval(tick, 15000);
  }

  // Tabs with real URLs (#services and so on)
  const tabs = $$('[role="tab"]'), panels = $$('[role="tabpanel"]'), main = $("main");
  if (tabs.length) {
    const show = (id, scroll) => {
      if (!panels.some(p => p.id === id)) id = "cases";
      tabs.forEach(t => { const on = t.hash === "#" + id; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
      panels.forEach(p => { p.hidden = p.id !== id; });
      if (scroll) { const y = main.getBoundingClientRect().top + scrollY; if (scrollY > y) scrollTo({ top: y, behavior: "instant" }); }
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", ev => { ev.preventDefault(); if (location.hash !== t.hash) history.pushState(null, "", t.hash); show(t.hash.slice(1), true); });
      t.addEventListener("keydown", ev => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
        if (d) { ev.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); n.click(); }
        if (ev.key === " ") { ev.preventDefault(); t.click(); }
      });
    });
    addEventListener("popstate", () => show(location.hash.slice(1), true));
    show(location.hash.slice(1), false);
    if (location.hash) requestAnimationFrame(() => scrollTo({ top: innerWidth < 1000 ? main.offsetTop : 0, behavior: "instant" }));
  }

  // Reviews: change every 6 seconds, wait while the pointer or keyboard focus is inside
  const rv = $(".reviews");
  if (rv) {
    const list = $("ul", rv), n = list.children.length, pb = $(".rev-pause", rv);
    let off = still.matches, timer;
    const at = () => Math.round(list.scrollLeft / list.clientWidth);
    const go = d => list.scrollTo({ left: ((at() + d + n) % n) * list.clientWidth, behavior: still.matches ? "instant" : "smooth" });
    const busy = () => document.hidden || (matchMedia("(hover: hover)").matches && list.matches(":hover")) || !!$(":focus-visible", rv);
    const arm = () => { clearInterval(timer); if (!off) timer = setInterval(() => { if (!busy()) go(1); }, 6000); };
    const label = () => { pb.setAttribute("aria-pressed", off); pb.setAttribute("aria-label", off ? "Play reviews" : "Pause reviews"); };
    $$("[data-dir]", rv).forEach(b => b.addEventListener("click", () => { go(+b.dataset.dir); arm(); }));
    pb.addEventListener("click", () => { off = !off; label(); arm(); });
    list.addEventListener("touchstart", arm, { passive: true });
    label(); arm();
  }

  // Stages: case headers always run, covers run on hover (or in view on touch screens)
  const touch = matchMedia("(hover: none)");
  const seen = new IntersectionObserver(es => es.forEach(x => { x.target.classList.toggle("seen", x.isIntersecting); }), { threshold: .35 });
  $$(".stage").forEach(s => {
    seen.observe(s);
    if (s.closest(".hero, .loop") || touch.matches) s.classList.add("auto");
  });
  $$(".pause").forEach(b => {
    const s = $(".stage", b.parentElement);
    if (still.matches) { b.remove(); return; }
    b.addEventListener("click", () => {
      const off = s.classList.toggle("paused");
      b.setAttribute("aria-pressed", off); b.setAttribute("aria-label", off ? "Play animation" : "Pause animation");
    });
  });

  // Kolaba: screens step through the phone in the middle, endlessly
  $$(".strip").forEach(strip => {
    const st = strip.closest(".stage"), base = [...strip.children], n = base.length;
    for (let k = 0; k < 2; k++) base.forEach(i => strip.append(i.cloneNode()));
    let i = n;
    const go = smooth => { strip.classList.toggle("move", smooth); strip.style.setProperty("--i", i); };
    go(false);
    if (still.matches) return;
    strip.addEventListener("transitionend", ev => { if (ev.target === strip && i >= n * 2) { i -= n; go(false); } });
    setInterval(() => { if (document.hidden || !st.classList.contains("seen") || st.classList.contains("paused")) return; if (i >= n * 2) { i -= n; go(false); strip.offsetWidth; } i++; go(true); }, 2400);
  });

  // Gallery reveal
  if (!still.matches) {
    const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { rootMargin: "0px 0px -8% 0px" });
    $$(".shots figure, .phones li").forEach(x => { if (x.getBoundingClientRect().top > innerHeight) { x.classList.add("rv"); io.observe(x); } });
  }
})();
