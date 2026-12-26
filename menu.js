// ============================================================================
// menu.js — the main menu as its own page (v19)
// Key art: Dal, hooded, with the four powers humming around him. The art is a
// still; the life comes from a canvas of slow wisps placed on the four points.
// ============================================================================
(function () {
  'use strict';
  const ART = { w: 1536, h: 864 };
  // where each power sits in the key art (fractions of the image)
  const POWERS = [
    { k: 'aura', x: 0.605, y: 0.23, c: [232, 84, 74] },
    { k: 'magic', x: 0.85, y: 0.17, c: [165, 118, 238] },
    { k: 'spirits', x: 0.585, y: 0.52, c: [92, 214, 226] },
    { k: 'holy', x: 0.90, y: 0.46, c: [244, 200, 96] },
  ];
  const ITEMS = [
    { id: 'continue', label: 'Continue', hint: () => continueHint() },
    { id: 'chronicles', label: 'Chronicles', hint: () => 'Your saved tales' },
    { id: 'new', label: 'New Tale', hint: () => 'Begin another story' },
    { id: 'settings', label: 'Settings', hint: () => 'Narrator, key, display' },
    { id: 'share', label: 'Share', hint: () => 'Send the game to a friend' },
  ];
  let root, cv, cx, raf = 0, sel = 0, parts = [], t0 = 0, geo = { s: 1, x: 0, y: 0 }, open = false;
  const $ = (s) => root.querySelector(s);

  function continueHint() {
    try { const c = getActiveCampaign(); if (!c || !(c.entries || []).length) return 'No tale yet'; return `${c.hero.name} · ${c.currentLocation || c.worldName} · Day ${c.worldClock.day}`; } catch (e) { return ''; }
  }
  function build() {
    root = document.createElement('div'); root.id = 'main-menu'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Main menu');
    root.innerHTML = `
      <div class="mm-art"></div><canvas class="mm-fx"></canvas><div class="mm-shade"></div><div class="mm-torch"></div>
      <div class="mm-col">
        <img class="mm-logo" src="./img/logo_a.webp" alt="" />
        <svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="mm-erode" x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.32" numOctaves="3" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -16 0 0 0 11.4" result="holes"/><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="3" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="rough"/><feComposite in="rough" in2="holes" operator="in"/></filter></svg>
        <div class="mm-word"><span class="mm-line"></span><h1 class="mm-title">Dal's Inn</h1></div>
        <div class="mm-sub">The Antique Dal's Inn</div>
        <div class="mm-list" role="menu">${ITEMS.map((it, i) => `<button type="button" class="mm-item" role="menuitem" data-i="${i}" data-id="${it.id}"><span class="mm-mark"></span><span class="mm-lab">${it.label}</span><span class="mm-hint"></span></button>`).join('')}</nav>
        <div class="mm-foot">Your tales and key stay on this device</div>
      </div>`;
    document.body.appendChild(root);
    root.appendChild($('[data-id="share"]'));   // a corner button, not a main choice
    root.querySelectorAll('.mm-item').forEach((b) => {
      b.addEventListener('mouseenter', () => choose(+b.dataset.i));
      b.addEventListener('focus', () => choose(+b.dataset.i));
      b.addEventListener('click', () => act(b.dataset.id));
    });
    cv = $('.mm-fx'); cx = cv.getContext('2d');
    window.addEventListener('resize', () => { if (open) layout(); });
    window.addEventListener('keydown', onKey);
  }
  function choose(i) { sel = (i + ITEMS.length) % ITEMS.length; root.querySelectorAll('.mm-item').forEach((b, j) => b.classList.toggle('sel', j === sel)); }
  function onKey(e) {
    if (!open) return;
    if (e.key === 'ArrowDown' || e.key === 's') { choose(sel + 1); e.preventDefault(); }
    else if (e.key === 'ArrowUp' || e.key === 'w') { choose(sel - 1); e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ') { act(ITEMS[sel].id); e.preventDefault(); }
    else if (e.key === 'Escape') { close(); }
  }
  function layout() {
    const W = root.clientWidth, H = root.clientHeight, dpr = W > 900 ? 1 : 0.5; // soft glows: more pixels cost CPU, not looks
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = Math.max(W / ART.w, H / ART.h), iw = ART.w * s, ih = ART.h * s;
    // desktop: Dal sits right of the menu column; narrow screens: centre him
    const x = W > 900 ? W - iw : Math.min(0, Math.max(W - iw, W * 0.5 - 0.72 * iw)), y = (H - ih) / 2;
    geo = { s, x, y, iw, ih };
    const art = $('.mm-art'); art.style.backgroundSize = `${iw}px ${ih}px`; art.style.backgroundPosition = `${x}px ${y}px`;
  }
  function seed() {
    parts = [];
    POWERS.forEach((p, pi) => { for (let i = 0; i < 26; i++) parts.push({ p, a: Math.random() * 6.28, r: 6 + Math.random() * 46, sp: (0.15 + Math.random() * 0.35) * (Math.random() < .5 ? -1 : 1), rise: 4 + Math.random() * 10, ph: Math.random() * 6.28, sz: 0.8 + Math.random() * 1.8 }); });
  }
  let lastDraw = 0;
  function frame(ts) {
    if (!open) return; raf = requestAnimationFrame(frame); if (ts - lastDraw < 50) return; lastDraw = ts; if (!t0) t0 = ts; const t = (ts - t0) / 1000;
    const W = root.clientWidth, H = root.clientHeight; cx.clearRect(0, 0, W, H); cx.globalCompositeOperation = 'lighter';
    const k = geo.iw / ART.w;   // art pixels -> screen pixels
    POWERS.forEach((p, i) => {
      const X = geo.x + p.x * geo.iw, Y = geo.y + p.y * geo.ih, pulse = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.7), R = (70 + pulse * 26) * k;
      const g = cx.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(${p.c},${0.20 + pulse * 0.10})`); g.addColorStop(0.4, `rgba(${p.c},${0.07 + pulse * 0.04})`); g.addColorStop(1, `rgba(${p.c},0)`);
      cx.fillStyle = g; cx.fillRect(X - R, Y - R, R * 2, R * 2);
    });
    parts.forEach((q) => {
      const X0 = geo.x + q.p.x * geo.iw, Y0 = geo.y + q.p.y * geo.ih, ang = q.a + t * q.sp, life = (t * 0.12 + q.ph) % 1;
      const rr = q.r * k * (0.6 + 0.4 * Math.sin(t * 0.7 + q.ph)), X = X0 + Math.cos(ang) * rr, Y = Y0 + Math.sin(ang) * rr * 0.7 - life * q.rise * k * 3;
      const a = Math.sin(life * Math.PI) * 0.55; cx.fillStyle = `rgba(${q.p.c},${a})`; cx.beginPath(); cx.arc(X, Y, q.sz * Math.max(0.8, k * 1.2), 0, 6.283); cx.fill();
    });
    cx.globalCompositeOperation = 'source-over';
    const fl = 0.85 + 0.15 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1); $('.mm-torch').style.opacity = fl.toFixed(3);
  }
  function show() {
    if (!root) build();
    root.querySelectorAll('.mm-hint').forEach((h, i) => { h.textContent = ITEMS[i].hint(); });
    const cont = root.querySelector('[data-id="continue"]'); let ok = false; try { const c = getActiveCampaign(); ok = !!(c && (c.entries || []).length); } catch (e) { /* */ }
    cont.classList.toggle('off', !ok); sel = ok ? 0 : 1; choose(sel);
    root.classList.add('open'); open = true; layout(); seed(); t0 = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    document.body.classList.add('menu-open');
  }
  function close() { if (!root) return; root.classList.remove('open'); open = false; cancelAnimationFrame(raf); document.body.classList.remove('menu-open'); }
  function act(id) {
    if (id === 'continue' && !act.ready) {
      // the campaign may still be loading behind the menu
      const it = root.querySelector('[data-id="continue"] .mm-hint'); if (it) it.textContent = 'Loading your chronicle…';
      root.classList.add('mm-loading');
      return (window.DalsReady || Promise.resolve()).then(() => { act.ready = true; root.classList.remove('mm-loading'); act('continue'); });
    }
    if (id === 'continue') { try { const c = getActiveCampaign(); if (!c || !(c.entries || []).length) { return act('new'); } } catch (e) { /* */ } close(); if (typeof switchTab === 'function') switchTab('story'); if (typeof scrollToLatestStory === 'function') scrollToLatestStory(); return; }
    if (id === 'settings') { close(); switchTab('settings'); return; }
    if (id === 'share') { shareAppWithFriends(); return; }
    // chronicles / new tale use the existing campaign sheet, on top of the menu
    DalsMenu.openSheet(id === 'new');
  }
  DalsHooks.provide('worldsOpen', function () { if (!open) show(); });
  // every caller of closeWorldsModal (switch, create, import) means 'go and play'
  DalsHooks.on('worldsClosed', function () { document.getElementById('worlds-modal').classList.remove('over-menu'); if (open) close(); });
  window.DalsMenu = {
    show, close,
    back() { document.getElementById('worlds-modal').classList.remove('open', 'over-menu'); },
    openSheet(toNew) {
      openWorldsModalCore(); const m = document.getElementById('worlds-modal'); m.classList.add('over-menu'); m.classList.toggle('to-new', !!toNew);
    },
  };
})();

// ---- "Get a key" links follow the chosen provider ---------------------------
(function () {
  const URLS = { gemini: 'https://aistudio.google.com/apikey', groq: 'https://console.groq.com/keys', openrouter: 'https://openrouter.ai/keys', openai: 'https://platform.openai.com/api-keys' };
  function sync() {
    const a = document.getElementById('onboard-key-link'), s = document.getElementById('onboard-provider'); if (a && s) a.href = URLS[s.value] || URLS.gemini;
    const b = document.getElementById('settings-key-link'), p = document.getElementById('provider-select'); if (b && p) b.href = URLS[p.value] || URLS.gemini;
  }
  DalsHooks.on('providerChanged', sync);
  window.DalsKeys = { sync, URLS };
  window.addEventListener('load', sync);
})();
