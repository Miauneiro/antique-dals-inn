// ============================================================================
// engine/bridge.js — Connects the rules engine to a campaign object
//
// The app calls these functions; they read and write the campaign (camp) and
// return plain results. The AI receives `promptText` from a resolved turn and
// narrates it. It never decides damage, enemy HP or injuries.
//
// Browser load order: combat.js, health.js, modes.js, bestiary.js, bridge.js.
// ============================================================================

(function (root) {
  'use strict';

  function E() {
    const D = root.DalsEngine;
    if (D && D.combat && D.health && D.bestiary && D.modes && D.threat && D.growth) return D;
    return {
      combat: require('./combat.js'), health: require('./health.js'),
      modes: require('./modes.js'), bestiary: require('./bestiary.js'),
      threat: require('./threat.js'), growth: require('./growth.js'),
    };
  }

  const MODE_KEYS = ['story', 'realistic'];
  const COMBAT_ACTIONS = ['none', 'attack', 'attack_gap', 'auto_resolve'];
  const TRIVIAL_FIGHT_SETTINGS = ['auto', 'ask', 'always'];

  // --------------------------------------------------------------------------
  // Mode
  // --------------------------------------------------------------------------
  function campaignMode(camp) {
    return MODE_KEYS.includes(camp.mode) ? camp.mode : 'story';
  }

  /** Apply the campaign's mode to the engine. Call before any engine work. */
  function useCampaign(camp) {
    camp.mode = campaignMode(camp);
    E().modes.applyMode(camp.mode);
    return camp.mode;
  }

  // --------------------------------------------------------------------------
  // Hero
  // --------------------------------------------------------------------------
  function armourFromAc(ac) {
    if (ac >= 16) return 'plate';
    if (ac >= 14) return 'chain';
    if (ac >= 12) return 'leather';
    return 'none';
  }

  /** Combat profile for heroes created before the engine existed: a trained adventurer. */
  function defaultProfile(hero) {
    return {
      attributes: { strength: 20, agility: 20, speed: 20, endurance: 20, durability: 20, reflexes: 20, senses: 20 },
      skills: { swordsmanship: 40 },
      weaponSkill: 'swordsmanship',
      weapon: 'longsword',
      attack: 'cut',
      armour: armourFromAc(hero.ac || 10),
      technique: 'none',
    };
  }

  function heroCombatant(camp) {
    const h = camp.hero;
    h.combatProfile = h.combatProfile || defaultProfile(h);
    const p = h.combatProfile;
    return {
      id: 'hero', name: h.name, hp: h.maxHp,
      attributes: E().growth.effectiveAttributes(p), skills: p.skills, weaponSkill: p.weaponSkill,
      weapon: p.weapon, attack: p.attack, armour: armourFromAc(h.ac || 10), technique: p.technique,
    };
  }

  /** Health state for the hero, kept in sync with hero.hp / hero.maxHp. */
  function heroHealth(camp) {
    const h = camp.hero;
    if (!h.health) h.health = { injuries: [], status: 'active', dyingRounds: 0 };
    h.health.hp = h.hp;
    h.health.maxHp = h.maxHp;
    if (h.health.status !== 'dead' && h.hp > 0 && h.health.status !== 'active') {
      h.health.status = 'active';
      h.health.dyingRounds = 0;
    }
    return h.health;
  }

  // --------------------------------------------------------------------------
  // Combat lifecycle
  // --------------------------------------------------------------------------
  function emptyCombat() {
    return { active: false, enemyName: '', enemyType: '', enemyHp: 0, enemyMaxHp: 0, threatDistance: '', round: 0, enemy: null, enemyHealth: null };
  }

  let seedCounter = 1;

  /** Threat of a template and rank for the hero as they are right now (no fight started). */
  function previewThreat(camp, enemyType, rank = 'common', samples) {
    useCampaign(camp);
    const enemy = E().bestiary.createEnemy(enemyType, null, rank);
    return E().threat.assess(heroCombatant(camp), heroHealth(camp), enemy, E().health.newState(enemy), 7, samples);
  }

  /** Tier of every template and rank, for the AI to pick fitting encounters. */
  function threatMap(camp) {
    const out = {};
    for (const k of E().bestiary.KEYS) {
      out[k] = {};
      for (const r of E().bestiary.RANK_KEYS) out[k][r] = previewThreat(camp, k, r, 100).tier;
    }
    return out;
  }

  /** One line per enemy type for the AI: common / veteran / elite tiers, with the elite's name. */
  function encounterGuide(camp) {
    const map = threatMap(camp);
    return Object.entries(map).map(([k, t]) =>
      `${k}: common=${t.common}, veteran=${t.veteran}, elite "${E().bestiary.rankLabel(k, 'elite')}"=${t.elite}`).join('; ');
  }

  function startCombat(camp, { enemyType, enemyName, enemyRank, threatDistance } = {}) {
    useCampaign(camp);
    const enemy = E().bestiary.createEnemy(enemyType, enemyName, enemyRank);
    const st = E().health.newState(enemy);
    const threat = E().threat.assess(heroCombatant(camp), heroHealth(camp), enemy, st, seedCounter++);
    camp.combat = {
      active: true, enemyName: enemy.name, enemyType: enemy.template, enemyRank: enemy.rank,
      enemyHp: st.hp, enemyMaxHp: st.maxHp, threatDistance: threatDistance || '',
      round: 0, enemy, enemyHealth: st,
      threat: { tier: threat.tier, winChance: Math.round(threat.winChance * 100) / 100, typicalWinHpLoss: threat.typicalWinHpLoss },
    };
    return camp.combat;
  }

  /** End a fight. outcome: victory | defeat | fled | null (no growth). Returns growth gains. */
  function endCombat(camp, outcome = null) {
    let gains = null;
    if (outcome && camp.combat && camp.combat.threat) {
      const profile = camp.hero.combatProfile || (camp.hero.combatProfile = defaultProfile(camp.hero));
      const w = E().combat.WEAPONS[profile.weapon];
      const pierceOnly = w && Object.values(w.attacks).every((a) => a.type === 'pierce');
      gains = E().growth.fromFight(profile, { tier: camp.combat.threat.tier, outcome, weaponIsPierceOnly: pierceOnly });
    }
    // Bleeding stops once the fight is over (basic field dressing).
    const hh = camp.hero.health;
    if (hh) hh.injuries.forEach((i) => { i.treated = true; });
    camp.combat = emptyCombat();
    return gains;
  }

  /** Short text for gains, for toasts and the AI. */
  function describeGains(gains) {
    if (!gains) return '';
    const parts = [];
    const f = (x) => (Math.round(x * 10) / 10).toFixed(1);
    if (gains.skill) parts.push(`${cap(gains.skill.name)} +${f(gains.skill.gain)} (now ${f(gains.skill.value)})`);
    for (const [k, v] of Object.entries(gains.attributes)) if (v >= 0.05) parts.push(`${cap(k)} +${f(v)}`);
    return parts.join(', ');
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function inCombat(camp) {
    return !!(camp.combat && camp.combat.active && camp.combat.enemy && camp.combat.enemyHealth);
  }

  /** Hit chance (0–1) for the hero attacking the current enemy, for choice hints. */
  function heroHitChance(camp, targeted = false) {
    if (!inCombat(camp)) return null;
    useCampaign(camp);
    const { combat, health } = E();
    const hero = heroCombatant(camp);
    const enemy = camp.combat.enemy;
    const att = combat.attackRating(hero, hero.weapon, hero.attack, { targeted: targeted && combat.FEATURES.targetedAttacks, state: heroHealth(camp) });
    const def = combat.defenceRating(enemy, camp.combat.round + 1, camp.combat.enemyHealth);
    return combat.hitChance(att, def);
  }

  // --------------------------------------------------------------------------
  // One player turn inside a fight
  // --------------------------------------------------------------------------
  /**
   * Resolve the hero's action and the enemy's response for one round.
   * playerAction: 'attack' | 'attack_gap' | 'none' (any non-attack action; the enemy still attacks).
   * Returns { playerAttack, enemyAttack, events, outcome, promptText }.
   * outcome: 'ongoing' | 'victory' | 'defeat'.
   */
  function resolveRound(camp, playerAction, rng = Math.random) {
    const mode = useCampaign(camp);
    const { combat, health } = E();
    const hero = heroCombatant(camp);
    const hs = heroHealth(camp);
    const c = camp.combat;
    const enemy = c.enemy;
    const es = c.enemyHealth;
    c.round += 1;
    const round = c.round;
    const result = { playerAttack: null, enemyAttack: null, events: { hero: [], enemy: [] }, outcome: 'ongoing' };

    if (playerAction === 'attack' || playerAction === 'attack_gap') {
      const targeted = playerAction === 'attack_gap' && combat.FEATURES.targetedAttacks;
      const r = combat.resolveAttack(hero, enemy, { weapon: hero.weapon, attack: targeted ? thrustOr(hero) : hero.attack, targeted },
        { rng, round, attackerState: hs, defenderState: es });
      if (r.hit) result.events.enemy.push(...health.applyHit(enemy, es, r));
      result.playerAttack = r;
    }

    if (!health.isOut(es)) {
      const r = combat.resolveAttack(enemy, hero, { weapon: enemy.weapon, attack: enemy.attack },
        { rng, round, attackerState: es, defenderState: hs });
      if (r.hit) result.events.hero.push(...health.applyHit(hero, hs, r));
      result.enemyAttack = r;
    }

    result.events.hero.push(...health.endOfRound(hs));
    result.events.enemy.push(...health.endOfRound(es));

    // Write back
    camp.hero.hp = hs.hp;
    c.enemyHp = es.hp;

    if (health.isOut(hs)) result.outcome = 'defeat';
    else if (health.isOut(es)) result.outcome = 'victory';

    result.heroStatus = hs.status;
    result.enemyStatus = es.status;
    result.mode = mode;
    result.threat = c.threat || null;
    result.promptText = describeRound(camp, result);
    if (result.outcome !== 'ongoing') {
      result.gains = endCombat(camp, result.outcome);
      const g = describeGains(result.gains);
      if (g) result.promptText += `\n- GROWTH from this fight: ${g}.`;
    }
    return result;
  }

  /**
   * Resolve a whole fight at once with the real rules (the hero keeps attacking).
   * Used for trivial fights. Returns the last round's result plus a one-line summary.
   */
  function resolveFight(camp, rng = Math.random) {
    const startHp = camp.hero.hp;
    const enemyName = camp.combat.enemyName;
    const heroName = camp.hero.name;
    const injuriesBefore = (camp.hero.health && camp.hero.health.injuries.length) || 0;
    let r; let rounds = 0;
    while (inCombat(camp) && rounds < 60) { r = resolveRound(camp, 'attack', rng); rounds++; }
    const lost = Math.max(0, startHp - camp.hero.hp);
    const newInjuries = ((camp.hero.health && camp.hero.health.injuries) || []).slice(injuriesBefore);
    let summary;
    if (r.outcome === 'victory') {
      summary = `${heroName} deals with ${enemyName} in ${rounds} exchange${rounds > 1 ? 's' : ''}`
        + (lost ? `, taking ${lost} damage` : ' without a scratch')
        + (newInjuries.length ? ` (${newInjuries.map((i) => `${i.severity} ${LOC[i.location] || i.location} wound`).join(', ')})` : '') + '.';
    } else {
      summary = `What should have been an easy fight goes wrong: ${enemyName} brings ${heroName} down after ${rounds} exchange${rounds > 1 ? 's' : ''}.`;
    }
    return { ...r, rounds, hpLost: lost, summary, promptText: `- QUICK FIGHT (resolved by the engine): ${summary}\n${r.promptText}` };
  }

  function thrustOr(c) {
    const w = E().combat.WEAPONS[c.weapon];
    return w.attacks.thrust ? 'thrust' : c.attack;
  }

  // --------------------------------------------------------------------------
  // Text for the AI (and the turn badge)
  // --------------------------------------------------------------------------
  const LOC = { head: 'head', torso: 'torso', arms: 'arm', legs: 'leg' };

  function describeAttack(r, attackerName, defenderName, realistic) {
    if (!r) return null;
    if (!r.hit) return `${attackerName} attacks ${defenderName}: MISS${r.critical === 'failure' ? ' (natural 1, clumsy)' : ''}.`;
    const where = LOC[r.location] || r.location;
    let s = `${attackerName} attacks ${defenderName}: HIT (${r.quality}${r.critical === 'success' ? ', natural 20' : ''}) to the ${where}, ${r.damage} damage`;
    if (r.armourBlocked > 0) s += ` (${r.armourBlocked} stopped by armour)`;
    if (r.action && r.action.targeted) s += ', aimed through a gap in the armour';
    return s + '.';
  }

  function describeEvents(name, events, realistic) {
    const out = [];
    for (const e of events) {
      if (e.type === 'injury') {
        const where = LOC[e.location] || e.location;
        let s = `${name} suffers a ${e.severity} ${where} injury`;
        if (realistic) {
          const p = (E().health.PENALTIES[e.location] || {})[e.severity];
          if (p && (p[0] || p[1])) s += ` (−${p[0]} attack, −${p[1]} defence)`;
          if (e.bleeding) s += `, bleeding ${e.bleeding} HP per round`;
        }
        out.push(s + '.');
      } else if (e.type === 'bleeding') out.push(`${name} bleeds ${e.amount} HP (now ${e.hp} HP).`);
      else if (e.type === 'dying') out.push(`${name} is DYING: ${e.roundsLeft} round(s) left unless stabilised.`);
      else if (e.type === 'incapacitated') out.push(`${name} collapses, incapacitated (alive).`);
      else if (e.type === 'dead') out.push(`${name} is DEAD (${e.cause}).`);
    }
    return out;
  }

  function describeRound(camp, r) {
    const realistic = r.mode === 'realistic';
    const heroName = camp.hero.name;
    const enemyName = camp.combat.enemyName;
    const lines = [];
    const pa = describeAttack(r.playerAttack, heroName, enemyName, realistic);
    if (pa) lines.push(pa);
    lines.push(...describeEvents(enemyName, r.events.enemy, realistic));
    const ea = describeAttack(r.enemyAttack, enemyName, heroName, realistic);
    if (ea) lines.push(ea);
    lines.push(...describeEvents(heroName, r.events.hero, realistic));
    lines.push(`${heroName} HP ${camp.hero.hp}/${camp.hero.maxHp}. ${enemyName} HP ${camp.combat.enemyHp}/${camp.combat.enemyMaxHp}.`);
    if (r.outcome === 'victory') lines.push(`OUTCOME: ${enemyName} is defeated (${r.enemyStatus}). The fight is over.`);
    else if (r.outcome === 'defeat') {
      lines.push(realistic
        ? `OUTCOME: ${heroName} falls (${r.heroStatus}). The fight is over.`
        : `OUTCOME: ${heroName} is knocked out. Story mode: the hero is NOT killed; they will wake up captured, robbed or rescued.`);
    } else lines.push('OUTCOME: the fight continues.');
    return lines.map((l) => `- ${l}`).join('\n');
  }

  // --------------------------------------------------------------------------
  // Injuries outside combat
  // --------------------------------------------------------------------------
  const STEP_DOWN = { critical: 'severe', severe: 'moderate', moderate: null, minor: null };

  /** Provisional rule: each day that passes, every injury heals one severity step. */
  function dailyRecovery(camp, days) {
    const hh = camp.hero.health;
    if (!hh || days <= 0) return [];
    const healed = [];
    for (let d = 0; d < days; d++) {
      hh.injuries = hh.injuries.filter((i) => {
        const next = STEP_DOWN[i.severity];
        if (!next) { healed.push(i); return false; }
        i.severity = next;
        i.bleeding = 0;
        return true;
      });
    }
    return healed;
  }

  /** Short labels for the status strip. Story mode shows words only, no numbers. */
  function injuryLabels(camp) {
    const hh = camp.hero.health;
    if (!hh || !hh.injuries.length) return [];
    const realistic = campaignMode(camp) === 'realistic';
    const names = { head: 'Head', torso: 'Torso', arms: 'Arm', legs: 'Leg' };
    return hh.injuries.map((i) => {
      let s = `${names[i.location] || i.location} wound (${i.severity})`;
      if (realistic) {
        const p = (E().health.PENALTIES[i.location] || {})[i.severity];
        if (p && (p[0] || p[1])) s += ` −${p[0]}/−${p[1]}`;
        if (i.bleeding && !i.treated) s += ' · bleeding';
      }
      return s;
    });
  }

  // --------------------------------------------------------------------------
  // Realistic mode: dying and death after a lost fight
  // --------------------------------------------------------------------------
  /** One stabilisation attempt while dying. success = the death-save roll succeeded. */
  function dyingAttempt(camp, success) {
    const hh = heroHealth(camp);
    if (hh.status !== 'dying') return { status: hh.status };
    if (success) {
      E().health.stabilise(hh);
      return { status: 'stabilised' };
    }
    hh.dyingRounds += 1;
    if (hh.dyingRounds >= 3) { hh.status = 'dead'; return { status: 'dead' }; }
    return { status: 'dying', roundsLeft: 3 - hh.dyingRounds };
  }

  const api = {
    MODE_KEYS, COMBAT_ACTIONS,
    campaignMode, useCampaign, armourFromAc, defaultProfile, heroCombatant, heroHealth,
    emptyCombat, startCombat, endCombat, inCombat, heroHitChance, resolveRound,
    previewThreat, threatMap, encounterGuide, describeGains, resolveFight, TRIVIAL_FIGHT_SETTINGS,
    dailyRecovery, injuryLabels, dyingAttempt,
  };

  root.DalsEngine = root.DalsEngine || {};
  root.DalsEngine.bridge = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
