(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  const PROJECTS = window.PROJECTS || [];
  const IMAGES = window.WORK_IMAGES || {};

  /* ---------- small things ---------- */
  const year = new Date().getFullYear();
  $$("[data-year]").forEach((el) => (el.textContent = year));

  /* ---------- fit text to its container width ---------- */
  function fit(el) {
    const box = el.parentElement;
    const cs = getComputedStyle(box);
    const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    el.style.fontSize = "";
    const w = el.scrollWidth;
    if (!w) return;
    const size = parseFloat(getComputedStyle(el).fontSize);
    el.style.fontSize = (size * avail) / w + "px";
  }
  const fitAll = () => $$(".fit").forEach(fit);

  /* ---------- render project cards ---------- */
  const cols = $$(".work__col");
  $(".work__count").textContent = PROJECTS.length;
  PROJECTS.forEach((p, i) => {
    const img = IMAGES[p.slug];
    const ratio = img ? img.w / img.h : p.ratio || 1;
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.slug = p.slug;
    card.dataset.cursor = "view";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Open project: ${p.title}`);
    card.style.order = i;
    // Loaded straight away (not lazily) so the intro can wait for them;
    // phones pick the 700px file, larger screens the 1200px one.
    const imgTag = img
      ? `<img src="${esc(img.pages[0].thumb)}" srcset="${esc(img.small)} 700w, ${esc(img.pages[0].thumb)} 1200w" sizes="(max-width: 700px) 92vw, 46vw" width="${img.w}" height="${img.h}" alt="${esc(p.title)}, ${esc(p.type)}" decoding="async">`
      : "";
    card.innerHTML = `
      <div class="card__media${img ? "" : " is-missing"}" style="--bg:${esc(p.color)};aspect-ratio:${ratio}">
        <div class="card__zoom">${imgTag}</div>
        <div class="card__ph"><span>${esc(p.title)}</span><small>image coming soon</small></div>
      </div>
      <div class="card__info">
        <span class="card__num">${String(i + 1).padStart(2, "0")}</span>
        <h3 class="card__title">${esc(p.title)}</h3>
        <span class="card__cat">${esc(p.category)}</span>
      </div>`;
    const im = $("img", card);
    if (im) im.addEventListener("error", () => $(".card__media", card).classList.add("is-missing"));
    cols[i % 2].appendChild(card);
  });

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (hasGsap) {
    gsap.registerPlugin(ScrollTrigger);
    if (!reduce && typeof window.Lenis !== "undefined") {
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }
  }
  function scrollToEl(el) {
    if (lenis) lenis.scrollTo(el, { duration: 1.4 });
    else el.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  }

  /* ---------- anchor links + mobile menu ---------- */
  const burger = $(".nav__burger");
  const menu = $(".menu");
  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.setAttribute("aria-hidden", !open);
    if (lenis) open ? lenis.stop() : lenis.start();
  }
  burger.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));

  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href");
    if (id.length < 2 || id.startsWith("#/")) return;
    const el = document.getElementById(id.slice(1));
    if (!el) return;
    e.preventDefault();
    if (document.body.classList.contains("menu-open")) setMenu(false);
    scrollToEl(el);
  });

  /* ---------- copy email ---------- */
  $$("[data-copy]").forEach((btn) => {
    const original = btn.textContent;
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.textContent = "copied ✓";
      } catch {
        window.location.href = "mailto:" + btn.dataset.copy;
      }
      setTimeout(() => (btn.textContent = original), 1800);
    });
  });

  // Re-checks what's under the mouse. Replaced by the real version when the custom cursor is active.
  let refreshCursor = () => {};

  /* ---------- project viewer ---------- */
  const viewer = $(".viewer");
  const vScroll = $(".viewer__scroll");
  let current = -1;
  let lastFocus = null;

  function fillViewer(i) {
    const p = PROJECTS[i];
    const img = IMAGES[p.slug];
    current = i;
    $(".viewer__index").textContent = `${String(i + 1).padStart(2, "0")} / ${String(PROJECTS.length).padStart(2, "0")}`;
    $(".viewer__cat").textContent = `(${p.category})`;
    $(".viewer__title").textContent = p.title;
    $(".viewer__tags").innerHTML = p.tags.map((t) => `<li>${esc(t)}</li>`).join("");
    $(".viewer__summary").textContent = p.summary;
    const wrap = $(".viewer__images");
    if (img && img.pages.length) {
      // width/height reserve the space so nothing jumps; the 1200px preview (usually
      // already downloaded) shows underneath until the full-size image is ready.
      wrap.innerHTML = img.pages
        .map((pg, n) => `<img src="${esc(pg.src)}" width="${pg.w}" height="${pg.h}" style="background-image:url('${esc(pg.thumb)}')" alt="${esc(p.title)}, page ${n + 1}" class="${pg.w < pg.h ? "is-portrait" : ""}" decoding="async">`)
        .join("");
    } else {
      wrap.innerHTML = `<div class="viewer__ph">Images for this project haven't been added yet.<br>Run tools/build_images.py to generate them.</div>`;
    }
    $(".viewer__next-title").textContent = PROJECTS[(i + 1) % PROJECTS.length].title;
    vScroll.scrollTop = 0;
  }

  function openProject(slug, push = true) {
    const i = PROJECTS.findIndex((p) => p.slug === slug);
    if (i < 0) return;
    lastFocus = document.activeElement;
    fillViewer(i);
    viewer.classList.add("is-open");
    viewer.setAttribute("aria-hidden", "false");
    document.body.classList.add("viewer-open");
    if (lenis) lenis.stop();
    if (push) history.pushState({ slug }, "", "#/" + slug);
    $(".viewer__close").focus({ preventScroll: true });
    refreshCursor();
    if (hasGsap && !reduce) {
      gsap.fromTo(viewer, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, ease: "expo.inOut", onComplete: refreshCursor });
      gsap.from(".viewer__title, .viewer__tags, .viewer__summary, .viewer__images > *", {
        y: 60, autoAlpha: 0, duration: 1, ease: "expo.out", stagger: 0.07, delay: 0.45
      });
    }
  }

  function closeProject(push = true) {
    if (!viewer.classList.contains("is-open")) return;
    const done = () => {
      viewer.classList.remove("is-open");
      viewer.setAttribute("aria-hidden", "true");
      if (hasGsap) gsap.set(viewer, { clearProps: "clipPath" });
      refreshCursor();
    };
    document.body.classList.remove("viewer-open");
    if (lenis) lenis.start();
    if (push) history.pushState(null, "", location.pathname + location.search);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
    refreshCursor();
    if (hasGsap && !reduce) gsap.to(viewer, { clipPath: "inset(0% 0% 100% 0%)", duration: 0.8, ease: "expo.inOut", onComplete: done });
    else done();
  }

  $(".work__grid").addEventListener("click", (e) => {
    const card = e.target.closest(".card");
    if (card) openProject(card.dataset.slug);
  });
  $(".work__grid").addEventListener("keydown", (e) => {
    const card = e.target.closest(".card");
    if (card && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openProject(card.dataset.slug); }
  });
  $(".viewer__close").addEventListener("click", () => closeProject());
  $(".viewer__next").addEventListener("click", () => {
    const next = (current + 1) % PROJECTS.length;
    history.replaceState({ slug: PROJECTS[next].slug }, "", "#/" + PROJECTS[next].slug);
    if (hasGsap && !reduce) {
      gsap.to(".viewer__scroll", {
        autoAlpha: 0, duration: 0.3, onComplete: () => {
          fillViewer(next);
          gsap.to(".viewer__scroll", { autoAlpha: 1, duration: 0.4 });
          gsap.from(".viewer__title, .viewer__tags, .viewer__summary, .viewer__images > *", { y: 50, autoAlpha: 0, duration: 0.9, ease: "expo.out", stagger: 0.06 });
        }
      });
    } else fillViewer(next);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (viewer.classList.contains("is-open")) closeProject();
    else if (document.body.classList.contains("menu-open")) setMenu(false);
  });
  window.addEventListener("popstate", () => {
    const slug = location.hash.startsWith("#/") ? location.hash.slice(2) : "";
    if (slug) openProject(slug, false);
    else closeProject(false);
  });

  /* ---------- download full-size images quietly in the background ---------- */
  // Runs after the intro, one image at a time, so opening a project is instant.
  // Skipped when the visitor has "data saver" turned on.
  function preloadFullImages() {
    if (navigator.connection && navigator.connection.saveData) return;
    const urls = PROJECTS.flatMap((p) => (IMAGES[p.slug] ? IMAGES[p.slug].pages : []).flatMap((pg) => [pg.thumb, pg.src]));
    let i = 0;
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 50));
    const next = () => {
      if (i >= urls.length) return;
      const im = new Image();
      im.onload = im.onerror = () => { i++; idle(next); };
      im.src = urls[i];
    };
    idle(next);
  }

  /* ---------- no animation library? show everything and stop ---------- */
  const loader = $(".loader");
  const openFromHash = () => {
    if (location.hash.startsWith("#/")) openProject(location.hash.slice(2), false);
  };

  if (!hasGsap || reduce) {
    loader.remove();
    document.body.classList.remove("is-loading");
    document.fonts?.ready.then(fitAll);
    fitAll();
    window.addEventListener("resize", fitAll);
    openFromHash();
    window.addEventListener("load", preloadFullImages);
    return;
  }

  /* =========================================================
     ANIMATIONS (GSAP)
     ========================================================= */

  // split helpers
  function splitChars(el) {
    const text = el.textContent;
    el.setAttribute("aria-label", text);
    el.innerHTML = [...text]
      .map((c) => (c === " " ? " " : `<span class="ch-mask" aria-hidden="true"><span class="ch">${esc(c)}</span></span>`))
      .join("");
    return $$(".ch", el);
  }
  function splitWords(el) {
    const out = [];
    [...el.childNodes].forEach((node) => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(" "));
          else {
            const s = document.createElement("span");
            s.className = "w";
            s.textContent = part;
            frag.appendChild(s);
            out.push(s);
          }
        });
        node.replaceWith(frag);
      } else if (node.nodeType === 1) {
        node.classList.add("w");
        out.push(node);
      }
    });
    return out;
  }

  /* ----- loader + hero intro ----- */
  const firstVisit = !sessionStorage.getItem("mp-seen");
  sessionStorage.setItem("mp-seen", "1");

  gsap.set(".hero__title .word", { yPercent: 115 });
  gsap.set(".sticker__in", { scale: 0, rotate: -120 });
  gsap.set(".hero__script", { clipPath: "inset(-40% 100% -40% -5%)" });
  gsap.set(".nav", { autoAlpha: 0 });
  gsap.set(".hero__top > *, .hero__bottom", { y: 24, autoAlpha: 0 });

  const MAX_WAIT = 9000; // never hold visitors on the loader longer than this
  const intro = gsap.timeline({ paused: firstVisit });
  const unlock = () => {
    if (!loader.isConnected) return;
    document.body.classList.remove("is-loading");
    loader.remove();
    ScrollTrigger.refresh();
    openFromHash();
    preloadFullImages();
  };
  setTimeout(unlock, MAX_WAIT + 5000); // safety net: never leave the page locked

  if (firstVisit) {
    // The counter follows the real download of the project card images,
    // so the work section is ready by the time the page appears.
    const count = $(".loader__count");
    const cardImgs = $$(".card img");
    let loaded = 0;
    const isDone = (im) => im.complete && im.naturalWidth > 0;
    cardImgs.forEach((im) => {
      const finish = () => {
        const decoded = im.decode ? im.decode().catch(() => {}) : Promise.resolve();
        decoded.then(() => loaded++);
      };
      if (isDone(im)) finish();
      else { im.addEventListener("load", finish, { once: true }); im.addEventListener("error", () => loaded++, { once: true }); }
    });
    const start = performance.now();
    let shown = 0;
    gsap.from(".loader__word span", { yPercent: 110, duration: 1, ease: "expo.out" });
    const tick = () => {
      const elapsed = performance.now() - start;
      const real = cardImgs.length && elapsed < MAX_WAIT ? (loaded / cardImgs.length) * 100 : 100;
      const target = Math.min(real, (elapsed / 1200) * 100); // at least ~1.2s so the intro still reads
      shown += (target - shown) * 0.12;
      if (target - shown < 0.6) shown = target;
      count.textContent = Math.round(shown);
      if (shown >= 100) { gsap.ticker.remove(tick); intro.play(); }
    };
    gsap.ticker.add(tick);
    intro
      .to(".loader__word span", { yPercent: -110, duration: 0.7, ease: "expo.in" })
      .to(loader, { clipPath: "inset(0% 0% 100% 0%)", duration: 1, ease: "expo.inOut" }, ">-0.2");
  } else {
    intro.to(loader, { autoAlpha: 0, duration: 0.4 });
  }
  intro.add(unlock);

  intro
    .to(".hero__title .word", { yPercent: 0, duration: 1.3, ease: "expo.out", stagger: 0.09 }, firstVisit ? "-=0.55" : "-=0.1")
    .to(".hero__script", { clipPath: "inset(-40% -5% -40% -5%)", duration: 1.1, ease: "power3.inOut" }, "-=0.9")
    .to(".sticker__in", { scale: 1, rotate: 0, duration: 1, ease: "back.out(1.8)", stagger: 0.08 }, "-=1")
    .to(".nav", { autoAlpha: 1, duration: 0.8 }, "-=1")
    .to(".hero__top > *, .hero__bottom", { y: 0, autoAlpha: 1, duration: 0.9, ease: "power3.out", stagger: 0.06 }, "<");

  /* ----- fit text (after fonts load) ----- */
  fitAll();
  document.fonts?.ready.then(() => { fitAll(); ScrollTrigger.refresh(); });
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { fitAll(); ScrollTrigger.refresh(); }, 150); });

  /* ----- custom cursor ----- */
  if (finePointer) {
    const cursor = $(".cursor");
    const label = $(".cursor__label");
    const cx = gsap.quickTo(cursor, "x", { duration: 0.35, ease: "power3" });
    const cy = gsap.quickTo(cursor, "y", { duration: 0.35, ease: "power3" });
    let mx = -1, my = -1;
    const setCursorFor = (el) => {
      const t = el && el.closest("[data-cursor]");
      cursor.classList.toggle("is-view", !!t);
      if (t) label.textContent = t.dataset.cursor;
      cursor.classList.toggle("is-hidden", !t && !!(el && el.closest("a, button")));
    };
    window.addEventListener("mousemove", (e) => { mx = e.clientX; my = e.clientY; cx(mx); cy(my); });
    document.addEventListener("mouseover", (e) => setCursorFor(e.target));
    // Scrolling moves the page under a still mouse without firing mouseover,
    // so look up what's under the pointer again whenever anything scrolls.
    refreshCursor = () => { if (mx >= 0) setCursorFor(document.elementFromPoint(mx, my)); };
    window.addEventListener("scroll", refreshCursor, { passive: true });
    vScroll.addEventListener("scroll", refreshCursor, { passive: true });
    document.addEventListener("mouseleave", () => cursor.classList.add("is-hidden"));
    document.addEventListener("mouseenter", () => cursor.classList.remove("is-hidden"));

    // magnetic buttons
    $$(".magnetic").forEach((el) => {
      const mx = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
      const my = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.3);
        my((e.clientY - r.top - r.height / 2) * 0.4);
      });
      el.addEventListener("mouseleave", () => { mx(0); my(0); });
    });

    // stickers follow the mouse a little
    const stickers = $$(".sticker").map((s) => ({
      x: gsap.quickTo($(".sticker__in", s), "x", { duration: 1.2, ease: "power3" }),
      y: gsap.quickTo($(".sticker__in", s), "y", { duration: 1.2, ease: "power3" }),
      d: parseFloat(s.dataset.depth) || 1
    }));
    $(".hero").addEventListener("mousemove", (e) => {
      const nx = e.clientX / innerWidth - 0.5;
      const ny = e.clientY / innerHeight - 0.5;
      stickers.forEach((s) => { s.x(nx * 40 * s.d); s.y(ny * 40 * s.d); });
    });
  }

  /* ----- hero scroll-out ----- */
  gsap.to(".hero__title", { yPercent: 25, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  $$(".sticker").forEach((s) => {
    const d = parseFloat(s.dataset.depth) || 1;
    gsap.to(s, { y: -160 * d, rotate: 25 * d, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  });

  /* ----- nav: hide on scroll down, active section ----- */
  const nav = $(".nav");
  ScrollTrigger.create({
    start: 0, end: "max",
    onUpdate(self) {
      nav.classList.toggle("is-hidden", self.direction === 1 && self.scroll() > 300 && !document.body.classList.contains("menu-open"));
    }
  });
  ["top", "about", "work", "services", "contact"].forEach((id) => {
    const sec = document.getElementById(id);
    const link = $(`.nav__links a[data-section="${id}"]`);
    if (!sec || !link) return;
    ScrollTrigger.create({
      trigger: sec, start: "top 50%", end: "bottom 50%",
      onToggle: (self) => self.isActive && ($$(".nav__links a").forEach((a) => a.classList.remove("is-active")), link.classList.add("is-active"))
    });
  });

  /* ----- marquees: loop, speed up with scroll, flip with direction ----- */
  $$(".marquee").forEach((m) => {
    const track = $(".marquee__track", m);
    track.innerHTML += track.innerHTML + track.innerHTML; // repeat content so it never runs out
    const base = parseFloat(m.dataset.dir) || 1;
    let x = 0, dir = 1, half = 0;
    const measure = () => (half = track.scrollWidth / 2);
    measure();
    window.addEventListener("resize", measure);
    gsap.ticker.add((t, dt) => {
      let v = 0;
      if (lenis) {
        if (lenis.direction) dir = lenis.direction;
        v = Math.min(Math.abs(lenis.velocity || 0), 60);
      }
      x += (1 + v * 0.25) * base * dir * (dt / 16);
      x = ((x % half) + half) % half;
      gsap.set(track, { x: -x });
    });
  });

  /* ----- generic reveals ----- */
  $$("[data-reveal]").forEach((el) =>
    gsap.from(el, { y: 40, autoAlpha: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } })
  );

  /* ----- big section titles: letters rise in ----- */
  $$("[data-chars]").forEach((el) => {
    const chars = splitChars(el);
    gsap.from(chars, { yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.035, scrollTrigger: { trigger: el, start: "top 85%" } });
  });

  /* ----- about: words light up as you scroll ----- */
  $$("[data-split]").forEach((el) => {
    const words = splitWords(el);
    gsap.fromTo(words, { opacity: 0.12 }, {
      opacity: 1, stagger: 0.05, ease: "none",
      scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 50%", scrub: true }
    });
  });

  /* ----- work cards ----- */
  $$(".card").forEach((card) => {
    const st = { trigger: card, start: "top 88%" };
    gsap.fromTo($(".card__media", card),
      { clipPath: "inset(14% 10% 14% 10% round 22px)" },
      { clipPath: "inset(0% 0% 0% 0% round 22px)", duration: 1.4, ease: "expo.out", scrollTrigger: st });
    gsap.fromTo($(".card__zoom", card), { scale: 1.3 }, { scale: 1, duration: 1.8, ease: "expo.out", scrollTrigger: st });
    gsap.from($(".card__info", card), { y: 24, autoAlpha: 0, duration: 1, ease: "power3.out", delay: 0.2, scrollTrigger: st });
  });
  gsap.matchMedia().add("(min-width: 701px)", () => {
    gsap.to(".work__col:nth-child(2)", {
      y: () => -innerHeight * 0.18, ease: "none",
      scrollTrigger: { trigger: ".work__grid", start: "top bottom", end: "bottom top", scrub: true, invalidateOnRefresh: true }
    });
  });

  /* ----- services: cards tumble in ----- */
  ScrollTrigger.batch(".service", {
    start: "top 90%",
    once: true,
    onEnter: (batch) => gsap.from(batch, {
      y: 120, rotate: () => gsap.utils.random(-8, 8), autoAlpha: 0,
      duration: 1.1, ease: "expo.out", stagger: 0.1, clearProps: "transform"
    })
  });

  /* ----- contact: giant "say hello" ----- */
  const hello = $(".contact__big");
  document.fonts?.ready.then(() => {
    fit(hello);
    const chars = [...hello.textContent].map((c) => (c === " " ? " " : `<span class="ch">${esc(c)}</span>`)).join("");
    hello.setAttribute("aria-label", hello.textContent);
    hello.innerHTML = chars;
    gsap.from($$(".ch", hello), {
      yPercent: 60, scaleY: 0.4, autoAlpha: 0, transformOrigin: "50% 100%",
      duration: 1.2, ease: "expo.out", stagger: 0.05,
      scrollTrigger: { trigger: ".contact", start: "top 70%" }
    });
    gsap.from(".contact__script", { autoAlpha: 0, rotate: -20, scale: 0.6, duration: 1, ease: "back.out(2)", scrollTrigger: { trigger: ".contact", start: "top 55%" } });
  });
})();
