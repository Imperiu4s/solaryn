/* „Pixel üveg” viselkedés (2026-12-19), a fusion.css párja. Minden része önálló és elhagyható:
   ha ez a fájl nem töltődik be, az oldal ugyanúgy működik, csak a finom mozgások maradnak el. */
(function () {
  'use strict';
  const root = document.documentElement;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  // ---- 1. Beúszás görgetéskor, elemenként kis késleltetéssel --------------------------------------
  const REVEAL = [
    '.sec-head', '.about > *', '.client-copy', '.client-shot', '.sub-head', '.vers', '.inv',
    '.log-entry', '.center-grid > *', '.member', '.faq-search, .faq-list > *', '.community > *',
    '.foot-grid > *', '.rules-intro-item', '.rules-warning', '.rules-toolbar', '.legal-sidebar',
    '.legal-card', '.sn-split > *'
  ].join(',');
  function setupReveal() {
    if (reduced() || !('IntersectionObserver' in window)) return;
    const items = $$(REVEAL).filter((el) => !el.closest('.hero'));
    if (!items.length) return;
    root.classList.add('fx');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('fx-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach((el) => {
      const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((c) => items.includes(c)) : [];
      el.style.setProperty('--fx-i', String(Math.min(sibs.indexOf(el), 8)));
      el.classList.add('fx-reveal');
      // ami már a képernyőn van, ne villanjon el
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) el.classList.add('fx-in');
      else io.observe(el);
    });
    // Biztonsági háló: görgetés végén minden, ami látszik vagy már fölöttünk van, megjelenik
    // (gyors ugrásnál, horgonylinknél vagy lassított háttérlapnál az observer kihagyhat elemet).
    let t = 0;
    const sweep = () => {
      $$('.fx-reveal:not(.fx-in)').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < innerHeight) { el.classList.add('fx-in'); io.unobserve(el); }
      });
    };
    addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(sweep, 140); }, { passive: true });
    addEventListener('load', sweep);
    // a később betöltött újdonságokat is figyeljük
    const log = document.getElementById('changelog');
    if (log) new MutationObserver(() => {
      $$('.log-entry:not(.fx-reveal)', log).forEach((el, i) => { el.style.setProperty('--fx-i', String(Math.min(i, 8))); el.classList.add('fx-reveal'); io.observe(el); });
    }).observe(log, { childList: true });
  }

  // ---- 2. Fényfolt az egér alatt a lapokon -------------------------------------------------------
  function setupSpotlight() {
    if (!fine) return;
    const sel = '.card, .faq-item, .mode-body, .log-entry, .board, .rules-intro-item, .legal-card, .vers';
    let raf = 0, last = null;
    document.addEventListener('pointermove', (e) => {
      last = e;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = last.target instanceof Element ? last.target.closest(sel) : null;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${last.clientX - r.left}px`);
        el.style.setProperty('--my', `${last.clientY - r.top}px`);
      });
    }, { passive: true });
  }

  // ---- 3. Számláló a „Solaryn számokban” táblán ---------------------------------------------------
  function setupCountUp() {
    if (reduced()) return;
    $$('.board dd').forEach((dd) => {
      const m = dd.textContent.trim().match(/^(\d+)(\+?)$/);
      if (!m) return;
      const to = Number(m[1]), plus = m[2];
      const t0 = performance.now() + 350, dur = 900;
      dd.textContent = '0' + plus;
      const step = (now) => {
        const p = Math.max(0, Math.min(1, (now - t0) / dur));
        dd.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + plus;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // ---- 4. Görgetésjelző: pixeles csík a fejléc alatt ------------------------------------------------
  function setupProgress() {
    const bar = document.createElement('div');
    bar.className = 'fx-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    let raf = 0;
    const upd = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    addEventListener('resize', upd, { passive: true });
    upd();
  }

  // ---- 5. A játékmód-szekció a kiválasztott mód színében dereng -------------------------------------
  function setupModeGlow() {
    const modes = document.getElementById('modes');
    if (!modes) return;
    const sync = () => {
      const t = modes.querySelector('.mode-tab.active');
      if (t) modes.style.setProperty('--mode-c', getComputedStyle(t).getPropertyValue('--c').trim());
    };
    new MutationObserver(sync).observe(modes, { subtree: true, attributes: true, attributeFilter: ['class'] });
    sync();
  }

  // ---- 6. Gyorsabb oldalváltás: az aloldal előtöltése, amikor az egér a link fölé ér ---------------
  function setupPrefetch() {
    const done = new Set();
    const conn = navigator.connection;
    if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ''))) return;
    const go = (e) => {
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!a || a.target === '_blank') return;
      let u;
      try { u = new URL(a.href, location.href); } catch { return; }
      if (u.origin !== location.origin || u.pathname === location.pathname || done.has(u.pathname)) return;
      done.add(u.pathname);
      const l = document.createElement('link');
      l.rel = 'prefetch';
      l.href = u.pathname;
      document.head.appendChild(l);
    };
    document.addEventListener('pointerover', go, { passive: true });
    document.addEventListener('touchstart', go, { passive: true });
    document.addEventListener('focusin', go);
  }

  function init() {
    setupReveal();
    setupSpotlight();
    setupCountUp();
    setupProgress();
    setupModeGlow();
    setupPrefetch();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
