(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)");

  // Language: keep the open tab when switching and remember the choice for the next visit
  $$(".lang a").forEach(a => a.addEventListener("click", () => {
    a.hash = location.hash;
    try { localStorage.setItem("lang", a.lang); } catch (_) {}
  }));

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
    // colours change at once and only the knob slides: fading the whole page made it jerk
    root.classList.add("flip"); setTheme(t);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("flip")));
  });

  // Cookie bar: shown where consent is needed (see the script in the page head) or from the button on the privacy page
  const ck = $(".ck"), again = $("[data-ck-open]");
  if (ck) {
    ck.hidden = !window.askCookies;
    $$("[data-ck]", ck).forEach(b => b.addEventListener("click", () => {
      const v = b.dataset.ck === "yes" ? "granted" : "denied";
      try { localStorage.setItem("cookies", b.dataset.ck); } catch (_) {}
      if (window.clarity) window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: v });
      ck.hidden = true; if (again) again.focus({ preventScroll: true });
    }));
    if (again) again.addEventListener("click", () => { ck.hidden = false; $("button", ck).focus({ preventScroll: true }); });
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
    const list = $("ul", rv), n = list.children.length;
    let timer;
    const step = () => list.children[1].getBoundingClientRect().left - list.children[0].getBoundingClientRect().left;  // slide plus gap
    const at = () => Math.round(list.scrollLeft / step());
    let goal = null, rest;  // the slide being scrolled to, so quick clicks add up
    const go = d => { goal = ((goal ?? at()) + d + n) % n; list.scrollTo({ left: goal * step(), behavior: still.matches ? "instant" : "smooth" }); };
    list.addEventListener("scroll", () => { clearTimeout(rest); rest = setTimeout(() => { goal = null; }, 200); }, { passive: true });
    const busy = () => document.hidden || (matchMedia("(hover: hover)").matches && list.matches(":hover")) || !!$(":focus-visible", rv);
    const arm = () => { clearInterval(timer); if (!still.matches) timer = setInterval(() => { if (!busy()) go(1); }, 6000); };
    $$("[data-dir]", rv).forEach(b => b.addEventListener("click", () => { go(+b.dataset.dir); arm(); }));
    list.addEventListener("touchstart", arm, { passive: true });
    arm();
  }

  // Stages: case headers and app covers always run; site covers scroll on hover (CSS), or in view on touch screens
  const touch = matchMedia("(hover: none)");
  const seen = new IntersectionObserver(es => es.forEach(x => { x.target.classList.toggle("seen", x.isIntersecting); }), { threshold: .35 });
  $$(".stage").forEach(s => {
    if (!s.closest(".hero")) seen.observe(s);
    if (s.closest(".hero, .loop") || touch.matches) s.classList.add("auto");
  });

  // Case cover: the page covers it on scroll; once it is fully covered the animation rests
  const hero = $(".hero"), wrap = $(".wrap");
  if (hero) {
    const check = () => {
      const open = wrap.getBoundingClientRect().top > parseFloat(getComputedStyle(hero).top) + 1;
      hero.classList.toggle("gone", !open); $(".stage", hero).classList.toggle("seen", open);
    };
    addEventListener("scroll", check, { passive: true }); addEventListener("resize", check); check();
  }

  // Covers further down load right after the page, so a fast scroll never meets an empty screen
  addEventListener("load", () => $$('.card img[loading="lazy"]').forEach(i => { i.loading = "eager"; }));

  // Kolaba: screens step through the phone in the middle, endlessly. Hover freezes them mid-move and lets them continue.
  $$(".strip").forEach(strip => {
    const st = strip.closest(".stage"), card = strip.closest(".card a"), base = [...strip.children], n = base.length;
    for (let k = 0; k < 2; k++) base.forEach(i => strip.append(i.cloneNode()));
    let i = n, hold = false, wait = 0, last = performance.now();
    const go = smooth => { strip.classList.toggle("move", smooth); strip.style.setProperty("--i", i); };
    go(false);
    if (still.matches) return;
    const moves = () => strip.getAnimations();
    const sync = () => moves().forEach(a => hold ? a.pause() : a.play());
    if (card && !touch.matches) {
      card.addEventListener("pointerenter", () => { hold = true; sync(); });
      card.addEventListener("pointerleave", () => { hold = false; sync(); });
    }
    setInterval(() => {
      const now = performance.now(), dt = Math.min(now - last, 200); last = now;
      if (document.hidden || hold || !st.classList.contains("seen") || moves().length) return;
      if ((wait += dt) < 1300) return;
      wait = 0;
      if (i >= n * 2) { i -= n; go(false); strip.offsetWidth; }
      i++; go(true);
    }, 100);
  });

  // MR.BONE: the symbols take turns in place of the O, like in the preloader of its site. One timer, so exactly one is visible.
  const bone = $(".bone");
  if (bone && !still.matches) {
    const st = bone.closest(".stage"), card = bone.closest("a"), sym = $$(".sym", bone);
    let k = 0;
    setInterval(() => {
      if (document.hidden || !st.classList.contains("seen") || (!touch.matches && card.matches(":hover")) || card.matches(":focus-visible")) return;
      sym[k].classList.remove("on"); k = (k + 1) % sym.length; sym[k].classList.add("on");
    }, 80);
  }

  // Gallery reveal
  if (!still.matches) {
    const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { rootMargin: "0px 0px -8% 0px" });
    $$(".shots figure, .phones li").forEach(x => { if (x.getBoundingClientRect().top > innerHeight) { x.classList.add("rv"); io.observe(x); } });
  }
})();
