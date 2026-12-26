// ============================================================================
// screens.js — v25 layout behaviour. Presentation only: it decorates what ui.js
// and visuals.js render (paintings, place colours, the fixed fight screen).
// ============================================================================
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const fighting = () => document.body.classList.contains('in-fight');

  // A new turn is read from its first line. One jump, in the same frame as the core's own scroll.
  // the fixed fight screen scrolls its prose box; everything else scrolls the page
  const scroller = () => $(fighting() && getComputedStyle($('story-scroll')).overflowY === 'auto' ? 'story-scroll' : 'main-scroll');
  function jump() {
    const box = scroller(), el = document.querySelector('#story-feed .story-entry.live'); if (!box || !el) return;
    if (document.body.classList.contains('turn-locked')) { box.scrollTop = box.scrollHeight; return; }   // waiting line, Retry
    const bar = !fighting() ? $('fight-result').offsetHeight : box.id === 'main-scroll' ? $('duel-board').offsetHeight : 0;
    box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - bar;
  }
  DalsHooks.provide('scrollLatest', () => { jump(); requestAnimationFrame(jump); });

  // colour for places that have no painting of their own
  const TONES = [['town', /\b(house|home|room|shop|smithy|forge|bakery|baker|healer|hut|cottage|hall|library|stable)/i], ['desert', /\b(desert|dunes?|sands?|salt flats?|flats|wastes?|steppe|badlands)\b/i],
    ['coast', /\b(wheelhouse|mill ?pond|lake|pool|falls|waters?|drowned)\b/i], ['castle', /\b(watchtower|tower|wall|rampart|bastion)\b/i]];
  // words the painting matcher does not know, where one of the paintings is clearly right
  const SURE = [['coast', /\b(deck|aboard|gangway|galley|cliffs?)\b/i]];
  const match = (list, text) => (list.find(([, re]) => re.test(text || '')) || [''])[0];

  // Full painting on arrival (visuals.js adds that one), a strip while staying, nothing if the place is unknown.
  function paint(camp) {
    const entries = document.querySelectorAll('#story-feed .story-entry'); const el = entries[entries.length - 1];
    entries.forEach((e) => e.classList.remove('live'));
    const V = window.DalsVisuals; const last = camp.entries.filter((e) => !e.isMilestone && !e.isOoc).pop();
    const scene = (V && last && (match(SURE, last.location) || V.sceneOfEntry(last))) || '';
    document.body.dataset.place = scene || (last && match(TONES, last.location)) || 'default';
    // a place label that only repeats the title says nothing
    const plain = (t) => String(t || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
    entries.forEach((e) => { const label = e.querySelector('.scene-header > span'), title = e.querySelector('.scene-title'); if (label && title) label.classList.toggle('repeat', plain(label.textContent) === plain(title.textContent)); });
    if (!el) return;
    el.classList.add('live');
    if (!V || document.body.classList.contains('no-art')) return;
    let plate = el.querySelector('.chapter-plate');
    const head = el.querySelector('.scene-header');
    if (!plate && scene && head) { plate = document.createElement('div'); plate.className = 'chapter-plate strip'; head.before(plate); }
    if (plate && scene) plate.style.backgroundImage = `url(./img/scene_${scene === 'tavern' && document.body.dataset.tod === 'night' ? 'tavern_night' : scene}.webp)`;
  }

  // ---- the fight screen: actions by the thumb ---------------------------------
  const hud = $('combat-hud');
  const mk = (id, label) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'mini-btn'; b.textContent = label; return b; };
  const use = mk('use-item-btn', 'Use'); use.setAttribute('aria-expanded', 'false');
  use.onclick = () => use.setAttribute('aria-expanded', String(hud.classList.toggle('items-open')));
  const heal = mk('quick-heal', ''); heal.hidden = true;
  if (hud) { const bar = $('combat-quick-bar'); hud.insertBefore(heal, bar); hud.insertBefore(use, bar); }
  function fightActions(camp) {
    const si = (camp.spells || []).findIndex((s) => s.healDice);
    const missing = camp.hero.maxHp - camp.hero.hp;
    const items = (camp.inventory || []).map((i, n) => ({ n, hp: Math.round(camp.hero.maxHp * i.healPct), ok: i.qty > 0 && i.healPct > 0 })).filter((i) => i.ok).sort((a, b) => a.hp - b.hp);
    const pick = items.find((i) => i.hp >= missing) || items[items.length - 1]; const ii = pick ? pick.n : -1;
    heal.hidden = si < 0 && ii < 0;
    if (!heal.hidden) {
      heal.textContent = ii >= 0 ? `Heal: ${camp.inventory[ii].name}` : camp.spells[si].name;
      heal.onclick = () => (ii >= 0 ? useConsumable(ii) : castHealSpell(si));
    }
    document.querySelectorAll('#choices-grid .choice-btn').forEach((b, i) => {
      const a = (camp.choices[i] || {}).combatAction;
      b.classList.toggle('is-attack', a === 'attack' || a === 'attack_gap');
    });
  }

  // injuries lie over the stage in a fight, so they never push a card out of reach
  function placeStatus(on) {
    const strip = $('status-strip'); if (!strip) return;
    if (on) $('duel-board').before(strip); else $('combat-hud').after(strip);
    strip.classList.toggle('on-stage', on);
  }
  // say when the actions go on below
  const dock = $('choices-dock');
  const cue = () => dock.classList.toggle('more', fighting() && dock.scrollHeight - dock.clientHeight - dock.scrollTop > 24);
  dock.addEventListener('scroll', cue); addEventListener('resize', cue);

  let seen = { id: null, n: -1 };
  DalsHooks.on('afterRender', (camp) => {
    if (!camp) return;
    const c = camp.combat; const on = !!(c && c.active && c.enemyHp > 0);
    document.body.classList.toggle('in-fight', on);
    document.body.classList.toggle('fight-opening', on && !c.round);
    if (!on) { hud.classList.remove('items-open'); use.setAttribute('aria-expanded', 'false'); }
    paint(camp); fightActions(camp); placeStatus(on);
    // after the duel board and the core's own scroll writes, before the frame is painted
    if (seen.id !== camp.id || camp.entries.length !== seen.n) requestAnimationFrame(jump);
    seen = { id: camp.id, n: camp.entries.length };
    requestAnimationFrame(cue);
  });

  // in a fight the prose box follows the narrator, and shows the clock and Cancel as soon as they appear
  const follow = new MutationObserver(() => { if (fighting() && $('streaming-box').style.display !== 'none') { const box = scroller(); box.scrollTop = box.scrollHeight; } });
  follow.observe($('streaming-box'), { childList: true, attributes: true, attributeFilter: ['style'] });
  follow.observe($('stream-body'), { childList: true });

  const camp = getActiveCampaign(); if (camp) DalsHooks.run('afterRender', camp);
})();

// ---- dialogs and accordions work from the keyboard -----------------------------
(function () {
  'use strict';
  const CLOSE = {   // the ones a player may dismiss; death and level-up need an answer
    'ooc-modal': () => closeOocModal(), 'camp-modal': () => document.getElementById('camp-modal').classList.remove('open'), 'worlds-modal': () => DalsMenu.back(),
  };
  const NAMES = { 'ooc-modal': 'Ask the narrator, out of character', 'worlds-modal': 'Chronicles and new tale', 'dice-modal': 'Dice roll', 'camp-modal': 'Make camp',
    'levelup-modal': 'Level up', 'comp-levelup-modal': 'Companion level up', 'death-modal': 'Your hero has fallen', 'onboarding-modal': 'First steps' };
  document.querySelectorAll('.modal-backdrop').forEach((m) => { m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', NAMES[m.id] || 'Dialog'); });
  // 1-5 choose; Enter carries on (confirm, roll, retry) or goes to the first choice. It never spends a turn by itself.
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('menu-open')) return;
    if (e.target.closest && e.target.closest('input, textarea, select, button, summary, [role="button"]')) return;
    const open = document.querySelector('.modal-backdrop.open');
    if (e.key === 'Enter' && open) {
      const go = { 'levelup-modal': 'lvlup-confirm', 'death-modal': 'death-roll-btn' }[open.id];
      if (go) { e.preventDefault(); document.getElementById(go).click(); }
      return;
    }
    if (open || !document.getElementById('tab-story').classList.contains('active')) return;
    const choices = Array.from(document.querySelectorAll('#choices-grid .choice-btn')).sort((a, b) => a.offsetTop - b.offsetTop || a.offsetLeft - b.offsetLeft);
    if (/^[1-5]$/.test(e.key)) { const b = choices[e.key - 1]; if (b && !b.disabled && b.offsetParent) { e.preventDefault(); b.click(); } }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const retry = document.querySelector('#retry-banner.show button');
      if (retry) retry.click(); else if (choices[0]) { choices[0].focus(); choices[0].scrollIntoView({ block: 'nearest' }); }
    }
  });
  // the dying text counts down with each roll
  new MutationObserver(() => {
    const hh = DalsEngine.bridge.heroHealth(getActiveCampaign());
    if (hh.status === 'dying') document.getElementById('death-desc').textContent = `You are bleeding out. Each roll is one round: succeed (DC 12) to stabilise. ${3 - hh.dyingRounds} round(s) left.`;
  }).observe(document.getElementById('death-roll-result'), { childList: true, characterData: true, subtree: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const open = Object.keys(CLOSE).find((id) => document.getElementById(id).classList.contains('open'));
      if (open) { e.preventDefault(); e.stopImmediatePropagation(); CLOSE[open](); }
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"]:not(button)')) { e.preventDefault(); e.target.click(); }
  }, true);
  const label = () => document.querySelectorAll('.card.acc:not(#skills-container .card) > h3').forEach((h) => { h.tabIndex = 0; h.setAttribute('role', 'button'); h.setAttribute('aria-expanded', String(h.parentElement.classList.contains('open'))); });
  DalsHooks.on('afterRender', label);
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.card.acc > h3')) setTimeout(label); });
  document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab !== 'story') document.getElementById('main-scroll').scrollTop = 0; }));
  label();
})();

// ---- level up: tap a skill instead of opening a select; the hero's painting on top
(function () {
  'use strict';
  const sel = document.getElementById('lvlup-skill-select'), chips = document.getElementById('lvlup-skill-chips'), modal = document.getElementById('levelup-modal');
  function draw(all) {
    const opts = Array.from(sel.options).map((o) => ({ v: o.value, mod: Number((/currently ([+-]?\d+)/.exec(o.textContent) || [])[1] || 0) }));
    const best = opts.slice().sort((a, b) => b.mod - a.mod);
    if (!all && best.length) sel.value = best[0].v;
    chips.innerHTML = '';
    (all ? best : best.slice(0, 5)).forEach((o) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (o.v === sel.value ? ' selected' : '');
      b.textContent = `${o.v} ${o.mod >= 0 ? '+' : ''}${o.mod}`; b.setAttribute('aria-pressed', String(o.v === sel.value));
      b.onclick = () => { sel.value = o.v; chips.querySelectorAll('.chip').forEach((c) => { c.classList.toggle('selected', c === b); c.setAttribute('aria-pressed', String(c === b)); }); };
      chips.appendChild(b);
    });
    if (!all && best.length > 5) { const m = document.createElement('button'); m.type = 'button'; m.className = 'chip more'; m.textContent = 'All skills'; m.onclick = () => draw(true); chips.appendChild(m); }
  }
  new MutationObserver(() => draw(false)).observe(sel, { childList: true });
  new MutationObserver(() => { const img = document.getElementById('header-avatar'); if (img && modal.classList.contains('open')) modal.querySelector('.lvl-art').style.backgroundImage = `url("${img.src}")`; })
    .observe(modal, { attributes: true, attributeFilter: ['class'] });
})();

// ---- hero, pack, journal: pictures first ---------------------------------------
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
  const KINDS = [['shield', /shield|armou?r|mail|plate|leather|helm|cloak|coat|gambeson|boot|glove/i], ['sword', /sword|blade|dagger|axe|bow|mace|spear|staff|hammer|knife|arrow/i],
    ['flask', /draught|potion|flask|elixir|tonic|oil|salve|spirits|vial/i], ['coin', /coin|crown|gem|ring|amulet|charm|trinket/i], ['scroll', /letter|map|scroll|note|book|tome|writ|bounty/i]];
  const kindOf = (name) => (KINDS.find(([, re]) => re.test(name || '')) || ['bag'])[0];

  // the three strongest skills, up front
  function bestSkills(camp) {
    let box = $('best-skills'); const card = document.querySelector('#tab-hero .hero-dossier-card'); if (!card) return;
    if (!box) { box = el('div', 'best-skills'); box.id = 'best-skills'; card.appendChild(box); }
    const all = [];
    for (const skills of Object.values(camp.hero.skills || {})) for (const [name, mod] of Object.entries(skills)) all.push([name, getTotalSkillModifier(camp, name)]);
    box.replaceChildren(...all.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, mod]) => {
      const d = el('div', 'best'); d.append(el('b', '', `${mod >= 0 ? '+' : ''}${mod}`), el('span', '', name)); return d;
    }));
  }
  // companions get a face
  function companionArt(camp) {
    const V = window.DalsVisuals; const list = $('hero-companions-list'); if (!V || !list) return;
    (camp.companions || []).forEach((c, i) => {
      const row = list.children[i]; if (!row || row.querySelector('.comp-face')) return;
      const cat = /cat|hound|dog|hawk|familiar|pet|wolf|raven|owl/i.test(`${c.role} ${c.desc}`);
      const face = el('div', 'comp-face'); face.setAttribute('aria-hidden', 'true');
      if (cat) face.innerHTML = V.icon('paw'); else face.style.backgroundImage = `url("${V.npcArt(c.name, c.desc || '', '')}")`;
      row.classList.add('comp-row'); row.prepend(face);
    });
  }
  // every item gets a type icon; a tap opens the row and only then can it be dropped
  function packRows(camp) {
    const V = window.DalsVisuals; if (!V) return;
    const lists = [['equipped-list', camp.equipped || []], ['inventory-list', (camp.inventory || []).filter((i) => i.qty > 0)], ['spells-list', camp.spells || []]];
    for (const [id, items] of lists) {
      Array.from($(id).children).forEach((row, i) => {
        const it = items[i]; if (!it || !row.classList.contains('item-row') || row.querySelector('.item-icon')) return;
        const ic = el('span', 'item-icon'); if (it.color) row.style.setProperty('--rar', it.color); ic.innerHTML = V.icon(id === 'spells-list' ? 'sparkle' : kindOf(it.name)); ic.style.color = it.color || 'var(--accent)';
        row.prepend(ic);
        if (id !== 'spells-list') { row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-expanded', 'false'); }
      });
    }
  }
  document.addEventListener('click', (e) => {
    const row = e.target.closest && e.target.closest('#tab-gear .item-row[role="button"], #tab-journal .codex-card');
    if (!row || e.target.closest('button, a, input')) return;
    const open = row.classList.toggle('open'); row.setAttribute('aria-expanded', String(open));
  });
  // the atlas is drawn when the Journal opens, so its caption is moved then too
  DalsHooks.on('tabShown', () => { const i = $('atlas-geo'), v = $('atlas-viewport'); if (i && v && i.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING) v.after(i); });
  DalsHooks.on('afterRender', (camp) => { if (!camp) return; bestSkills(camp); companionArt(camp); packRows(camp);
    document.querySelectorAll('.codex-card').forEach((c) => { c.tabIndex = 0; c.setAttribute('role', 'button'); });
    const i = $('atlas-geo'), v = $('atlas-viewport'); if (i && v && i.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING) v.after(i); });
  DalsHooks.run('afterRender', getActiveCampaign());
})();
