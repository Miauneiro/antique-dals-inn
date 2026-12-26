// ============================================================================
// feel.js — game feel. Presentation only: it reads what the engine already
// decided and shows it. All feedback goes through one function, fire(), and every
// event has a tier, so the whole game stays proportional:
//   small   miss, blocked              a word on the card
//   medium  hit, damage taken, heal    number, short flash (shake only if hurt)
//   large   critical, victory, defeat  one banner at a time, longer hold
// Nothing here blocks input, and every outcome is also written as text.
// ============================================================================
(function () {
  'use strict';

  // The only wording read from the engine report: did the enemy hit, and was it a natural 20.
  // (sims/feel.test.js checks this against the real describeRound.)
  function enemyLine(text, foe, hero) {
    const head = `- ${foe} attacks ${hero}: `;
    const line = String(text || '').split('\n').find((l) => l.startsWith(head)); if (!line) return null;
    const rest = line.slice(head.length); const hit = rest.startsWith('HIT');
    return { hit, crit: hit && rest.includes(', natural 20)') };
  }
  // What one resolved round means, from the pending turn and the state after the engine ran.
  function readRound(p, camp) {
    if (!p || !p.preEngine) return null;
    const pre = JSON.parse(p.preEngine); const foe = pre.combat.enemyName; const hero = camp.hero.name;
    const outcome = p.engineOutcome || 'ongoing'; const badge = (p.actionMeta && p.actionMeta.badge) || '';
    const quick = /QUICK FIGHT/.test(p.engineText);
    const attacked = !p.actionMeta.isNoRoll && /^(Hit ·|Miss$)/.test(badge);   // isCritSuccess also means skill crits
    const foeHp = outcome === 'victory' ? 0 : outcome === 'ongoing' ? camp.combat.enemyHp : pre.combat.enemyHp;
    const foeLost = outcome === 'victory' ? Number((/(\d+) dmg/.exec(badge) || [])[1] || pre.combat.enemyHp) : Math.max(0, pre.combat.enemyHp - foeHp);
    return {
      foe, outcome, foeHp, foeMax: pre.combat.enemyMaxHp,
      mine: attacked && !quick ? { hit: !!p.actionMeta.success, crit: !!p.isCritSuccess, n: foeLost } : null,
      theirs: quick ? null : enemyLine(p.engineText, foe, hero),
      heroLost: Math.max(0, pre.hero.hp - camp.hero.hp),
    };
  }
  // the one line that stays after the numbers have gone
  function summary(r, round) {
    const out = [`Round ${round}.`];
    const m = r.mine;
    if (m) out.push(!m.hit ? 'You miss.' : !m.n ? 'Your blow is blocked.' : m.crit ? `Critical hit for ${m.n}.` : `You hit for ${m.n}.`);
    const t = r.theirs;
    if (r.heroLost) out.push(t && t.hit ? `${r.foe} ${t.crit ? 'lands a critical blow' : 'hits you'} for ${r.heroLost}.` : `You lose ${r.heroLost} health.`);
    else if (t) out.push(t.hit ? `You block ${r.foe}.` : `${r.foe} misses.`);
    if (r.outcome === 'victory') out.push(`${r.foe} is beaten.`); else if (r.outcome === 'defeat') out.push('You fall.');
    return out.join(' ');
  }
  if (typeof document === 'undefined') { module.exports = { enemyLine, readRound, summary }; return; }

  const $ = (id) => document.getElementById(id);
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EVENTS = {
    miss:    { tier: 'small', word: 'Miss' },
    blocked: { tier: 'small', word: 'Blocked' },
    hit:     { tier: 'medium', shake: 6, flash: 'red' },
    heal:    { tier: 'medium', flash: 'green' },
    crit:    { tier: 'large', shake: 11, flash: 'gold', banner: 'Critical hit' },
    foecrit: { tier: 'large', shake: 11, flash: 'red', banner: 'Critical blow' },
    victory: { tier: 'large', flash: 'gold', banner: 'Victory' },
    defeat:  { tier: 'large', shake: 11, flash: 'red', banner: 'You fall' },
  };

  function animate(el, frames, opts) { if (el && el.animate && !calm()) el.animate(frames, opts); }
  // shake that decays to exactly rest
  function shake(el, px, delay) {
    animate(el, [0, -1, .8, -.55, .35, -.18, 0].map((k) => ({ transform: `translateX(${k * px}px)` })), { duration: 380, delay, easing: 'linear' });
  }
  function overlay(cls, text, ms, parent) {
    const d = document.createElement('div'); d.className = cls; if (text) d.textContent = text;
    (parent || document.body).appendChild(d); setTimeout(() => d.remove(), ms); return d;
  }
  // who: 'foe' | 'you' (the card it happens to)
  const card = (who) => document.querySelector(`#duel-board.active .side.${who}`) || (who === 'you' ? $('hud-hp') : null);

  function fire(name, { who = 'you', n = 0, sub = '', quiet = false } = {}) {
    const ev = EVENTS[name]; if (!ev) return;
    const at = card(who); const hurt = who === 'you' && !!ev.shake;
    const freeze = ev.tier === 'large' ? 120 : ev.tier === 'medium' ? 60 : 0;   // impact hold before the shake
    if (at) {
      const word = ev.word || (n ? `${name === 'heal' ? '+' : '−'}${n}` : '');
      if (word) overlay(`fx-word fx-${name} fx-${ev.tier}`, word, 1600, at);
      if (ev.flash) overlay(`fx-flash fx-${ev.flash}`, '', 450, at);
      if (hurt) shake(at, ev.shake, freeze);   // shake means "you were hurt"
      else if (who === 'foe' && ev.shake) animate(at, [{ transform: 'scale(1)' }, { transform: `scale(${ev.tier === 'large' ? .93 : .97})` }, { transform: 'scale(1)' }], { duration: 250, delay: freeze });
      if (ev.tier === 'small') animate(at, [{ transform: 'translateX(0)' }, { transform: `translateX(${who === 'foe' ? -8 : 8}px)` }, { transform: 'translateX(0)' }], { duration: 260 });
    }
    if (ev.banner && !quiet) {
      document.querySelectorAll('.fx-banner').forEach((b) => b.remove());   // one at a time, the latest wins
      const b = overlay(`fx-banner fx-${name}`, '', 1900); b.setAttribute('role', 'status');
      overlay('fx-banner-title', ev.banner, 1900, b); if (sub) overlay('fx-banner-sub', sub, 1900, b);
    }
    if (hurt && navigator.vibrate && !calm()) { try { navigator.vibrate(ev.tier === 'large' ? [60, 40, 60] : 40); } catch (e) { /* optional */ } }
  }

  // --------------------------------------------------------------------------
  // Health shown in three places (stage, header, desktop rail) changes at once
  // --------------------------------------------------------------------------
  function setBar(who, hp, max) {
    const pct = `${Math.max(0, Math.min(100, hp / Math.max(1, max) * 100))}%`, text = `${Math.max(0, hp)} / ${max}`;
    const s = document.querySelector(`#duel-board .side.${who}`);
    if (s) { const fill = s.querySelector('.bar-fill'), label = s.querySelector('.meta > .hp'); if (fill) fill.style.width = pct; if (label) label.textContent = text; }
    if (who !== 'you') return;
    const hud = document.querySelector('#hud-hp span'); if (hud) hud.textContent = `${Math.max(0, hp)}/${max}`;
    if ($('rail-hp-bar')) { $('rail-hp-bar').style.width = pct; $('rail-hp-text').textContent = text; }
  }

  let snap = null, busyUntil = 0, resultFor = null;
  function result() {
    let el = $('fight-result');
    if (!el) { el = document.createElement('p'); el.id = 'fight-result'; el.setAttribute('role', 'status'); $('duel-board').after(el); }
    return el;
  }
  function take(camp) {
    const c = camp.combat; const fighting = !!(c && c.active && c.enemyHp > 0);
    snap = { id: camp.id, round: camp.round, hp: camp.hero.hp, fighting, pending: !!camp.pendingTurn };
  }
  function roundResolved() {
    const camp = getActiveCampaign(); if (!camp) return;
    // the round is shown once, when it is resolved: a retry, even after a reload, does not replay the blows
    const p = camp.pendingTurn; if (!p || p.shown) return;
    if (!p.engineText) { if ($('fight-result')) $('fight-result').textContent = ''; resultFor = null; return; }
    p.shown = true; saveAppState();
    const r = readRound(p, camp); if (!r) return;
    const decided = r.outcome !== 'ongoing'; let t = 0;
    const hp = camp.hero.hp, max = camp.hero.maxHp;
    const line = result(); line.textContent = ''; resultFor = { id: camp.id, round: camp.round };
    if (r.mine) {
      const m = r.mine;
      fire(!m.hit ? 'miss' : !m.n ? 'blocked' : m.crit ? 'crit' : 'hit', { who: 'foe', n: m.n, quiet: decided, sub: `${camp.hero.name} strikes true` });
      t = 600;
    }
    setBar('foe', r.foeHp, r.foeMax);
    const theirs = r.theirs; const lost = r.heroLost;
    if (theirs || lost) {
      setTimeout(() => {
        setBar('you', hp, max);
        if (theirs && !theirs.hit && !lost) fire('miss');
        else if (!lost) fire('blocked');
        else fire(theirs && theirs.crit ? 'foecrit' : 'hit', { n: lost, quiet: decided, sub: `${r.foe} lands a critical blow` });
      }, t);
      t += 600;
    }
    if (decided) {
      setTimeout(() => {
        fire(r.outcome, { sub: r.outcome === 'victory' ? `${r.foe} is beaten` : `${r.foe} stands over you` });
        const s = document.querySelector('#duel-board .side.foe'); if (s && r.outcome === 'victory') s.classList.add('down');
      }, t);
      t += 1900;
    }
    // written after the blows have landed, so it does not give them away
    const told = summary(r, (JSON.parse(p.preEngine).combat.round || 0) + 1);
    setTimeout(() => { if (resultFor && resultFor.id === camp.id) line.textContent = told; }, Math.max(0, t - (decided ? 1900 : 0)));
    busyUntil = Date.now() + t + 400;
    if (snap) { snap.hp = hp; snap.pending = true; if (decided) snap.fighting = false; }
  }

  DalsHooks.on('afterRender', (camp) => {
    if (!camp) return;
    // another campaign or a rewind: the line no longer belongs here
    if (resultFor && (resultFor.id !== camp.id || camp.round < resultFor.round)) { result().textContent = ''; resultFor = null; }
    const prev = snap && snap.id === camp.id && camp.round >= snap.round ? snap : null;
    take(camp);
    // "Change action" puts the old health back: that is not healing
    if (!prev || (prev.pending && !camp.pendingTurn && camp.round === prev.round)) return;
    const d = snap.hp - prev.hp;   // healing and story damage, outside the engine's round
    if (d < 0) fire('hit', { n: -d }); else if (d > 0) fire('heal', { n: d });
  });
  // the growth toast would give the outcome away: hold it until the dice and the blows are done
  DalsHooks.on('toastDelay', () => ($('dice-modal').classList.contains('open') ? 400 : Math.max(0, busyUntil - Date.now())));

  // the streaming box appears right after the engine resolved the round
  const box = $('streaming-box');
  if (box) new MutationObserver(() => { if (box.style.display !== 'none') roundResolved(); }).observe(box, { attributes: true, attributeFilter: ['style'] });

  result();
  window.DalsFeel = { fire, EVENTS };
  const camp = getActiveCampaign(); if (camp) take(camp);
})();
