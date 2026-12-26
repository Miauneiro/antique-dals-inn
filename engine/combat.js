// ============================================================================
// engine/combat.js — Deterministic combat rules (v0.4 working baseline)
//
// Pure rules: no DOM, no AI, no storage. The AI proposes an action, this
// module resolves it, the AI narrates the returned result.
//
// Not wired into index.html yet. Features the UI / choices can't show yet are
// switched off in FEATURES instead of being deleted.
//
// Works in the browser (window.DalsEngine.combat) and in Node (require).
// ============================================================================

(function (root) {
  'use strict';

  // --------------------------------------------------------------------------
  // Feature flags — turn on as the UI and choices learn to show them
  // --------------------------------------------------------------------------
  const FEATURES = {
    damageTypes: true,      // armour resists cut / pierce / blunt differently
    coverage: true,         // a hit may land on an unprotected location
    encumbrance: true,      // heavy armour lowers defence
    fatigue: false,         // long fights wear down armoured fighters (needs round tracking in UI)
    targetedAttacks: false, // "aim for the gaps" choice (needs a choice type in the AI schema)
  };

  // --------------------------------------------------------------------------
  // Tunable numbers — working baselines, change after testing
  // --------------------------------------------------------------------------
  const CONFIG = {
    ratingMax: 20,
    // Attribute 1–100 -> 0–8 (1–10 -> 0, 11–20 -> 1 ... 81–100 -> 8)
    attributeBands: [10, 20, 30, 40, 50, 60, 70, 80],
    // Skill 1–100 -> 0–6
    skillBands: [10, 25, 40, 55, 70, 85],
    technique: { none: 0, learned: 0, practised: 1, refined: 2, mastered: 2 }, // capped at 2 in ratings
    margin: { grazeMax: 4, strongMin: 10 },
    nat20Bonus: 5,
    nat1Misses: true,       // a natural 1 on the attack always misses (mirrors nat 20 always landing)
    gapPenaltyBase: 6,      // targeted attack penalty = max(1, base - skill contribution)
    gapPenaltyMin: 1,
  };

  const ARMOUR = {
    none:    { res: { cut: 0, pierce: 0, blunt: 0 }, coverage: 0.00, encumbrance: 0, fatigueFrom: 99 },
    leather: { res: { cut: 2, pierce: 1, blunt: 1 }, coverage: 0.60, encumbrance: 0, fatigueFrom: 99 },
    chain:   { res: { cut: 4, pierce: 2, blunt: 1 }, coverage: 0.70, encumbrance: 1, fatigueFrom: 8 },
    plate:   { res: { cut: 6, pierce: 3, blunt: 2 }, coverage: 0.85, encumbrance: 2, fatigueFrom: 6 },
  };

  const WEAPONS = {
    // Each attack has its own damage type and die: a thrust finds gaps in armour but hits lighter.
    longsword: { strBonus: true,  attacks: { cut: { type: 'cut', die: 8 }, thrust: { type: 'pierce', die: 6 } } },
    shortsword:{ strBonus: true,  attacks: { cut: { type: 'cut', die: 6 }, thrust: { type: 'pierce', die: 6 } } },
    spear:     { strBonus: true,  attacks: { thrust: { type: 'pierce', die: 8 } } },
    axe:       { strBonus: true,  attacks: { chop: { type: 'cut', die: 10 } } },
    claws:     { strBonus: true,  attacks: { rake: { type: 'cut', die: 6 } } },
    fangs:     { strBonus: true,  attacks: { bite: { type: 'pierce', die: 6 } } },
    fists:     { strBonus: true,  attacks: { punch: { type: 'blunt', die: 3 } } },
    dagger:    { strBonus: false, attacks: { stab: { type: 'pierce', die: 4 }, slash: { type: 'cut', die: 4 } } },
    mace:      { strBonus: true,  attacks: { strike: { type: 'blunt', die: 6 } } },
    club:      { strBonus: true,  attacks: { strike: { type: 'blunt', die: 6 } } },
  };

  // --------------------------------------------------------------------------
  // Random numbers — injectable so tests and replays are reproducible
  // --------------------------------------------------------------------------
  function makeRng(seed) {
    // mulberry32
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const d = (rng, sides) => 1 + Math.floor(rng() * sides);

  // Health module (engine/health.js). In the browser load it before this file.
  const H = () => (root.DalsEngine && root.DalsEngine.health)
    || (typeof require === 'function' ? require('./health.js') : null);
  const injuryPenalty = (state) => (state && H() ? H().penalties(state) : { attack: 0, defence: 0 });

  // --------------------------------------------------------------------------
  // Conversions
  // --------------------------------------------------------------------------
  function band(value, bands) {
    let i = 0;
    while (i < bands.length && value > bands[i]) i++;
    return i;
  }
  const attrContribution = (v) => band(v, CONFIG.attributeBands);
  const skillContribution = (v) => band(v, CONFIG.skillBands);
  const techContribution = (p) => Math.min(2, CONFIG.technique[p || 'none'] || 0);
  const clampRating = (r) => Math.max(0, Math.min(CONFIG.ratingMax, r));

  /**
   * Action rating 0–20 = primary attr + floor(secondary attr / 2) + skill + technique + modifier.
   * The rating is derived per action; it is never stored on the character.
   */
  function actionRating(c, { primary, secondary, skill, technique, modifier = 0 }) {
    const r = attrContribution(c.attributes[primary])
      + Math.floor(attrContribution(c.attributes[secondary]) / 2)
      + skillContribution(c.skills[skill] || 0)
      + techContribution(technique)
      + modifier;
    return clampRating(r);
  }

  function armourOf(c) {
    return ARMOUR[c.armour || 'none'];
  }

  function fatiguePenalty(c, round) {
    if (!FEATURES.fatigue) return 0;
    const start = armourOf(c).fatigueFrom + attrContribution(c.attributes.endurance);
    return Math.max(0, round - start);
  }

  function attackRating(c, weaponKey, attackKey, opts = {}) {
    const w = WEAPONS[weaponKey];
    const dtype = w.attacks[attackKey].type;
    const heavy = w.strBonus && dtype !== 'pierce';
    const primary = heavy && c.attributes.strength > c.attributes.agility ? 'strength' : 'agility';
    const secondary = primary === 'strength' ? 'agility' : 'strength';
    let modifier = (opts.modifier || 0) - injuryPenalty(opts.state).attack;
    if (opts.targeted) modifier -= gapPenalty(c, c.weaponSkill);
    return actionRating(c, { primary, secondary, skill: c.weaponSkill, technique: c.technique, modifier });
  }

  function defenceRating(c, round = 1, state = null) {
    let modifier = -injuryPenalty(state).defence;
    if (FEATURES.encumbrance) modifier -= armourOf(c).encumbrance;
    modifier -= fatiguePenalty(c, round);
    return actionRating(c, {
      primary: 'reflexes', secondary: 'agility', skill: c.weaponSkill, technique: c.technique, modifier,
    });
  }

  function gapPenalty(c, skill) {
    return Math.max(CONFIG.gapPenaltyMin, CONFIG.gapPenaltyBase - skillContribution(c.skills[skill] || 0));
  }

  // --------------------------------------------------------------------------
  // Resolution
  // --------------------------------------------------------------------------
  /**
   * Resolve one attack. Returns a plain result object for the AI to narrate.
   * action = { weapon, attack, targeted?, modifier? }
   */
  function resolveAttack(attacker, defender, action, { rng, round = 1, attackerState = null, defenderState = null } = {}) {
    rng = rng || Math.random;
    const targeted = FEATURES.targetedAttacks && !!action.targeted;
    const w = WEAPONS[action.weapon];
    const { type: damageType, die } = w.attacks[action.attack];
    const aRating = attackRating(attacker, action.weapon, action.attack, { targeted, modifier: action.modifier, state: attackerState });
    const dRating = defenceRating(defender, round, defenderState);
    const aRoll = d(rng, 20);
    const dRoll = d(rng, 20);
    let margin = (aRoll + aRating) - (dRoll + dRating);
    const critical = aRoll === 20 ? 'success' : aRoll === 1 ? 'failure' : null;
    if (critical === 'success') margin = Math.max(margin, 1) + CONFIG.nat20Bonus;
    if (critical === 'failure' && CONFIG.nat1Misses) margin = Math.min(margin, 0);

    const result = {
      attacker: attacker.id, defender: defender.id, action: { ...action, targeted },
      rolls: { attacker: aRoll, defender: dRoll },
      ratings: { attack: aRating, defence: dRating },
      margin, critical, hit: margin > 0, quality: 'miss',
      damageType, location: null, rawDamage: 0, armourBlocked: 0, damage: 0, protectedLocation: false,
    };
    if (!result.hit) return result; // ties favour the defender

    let dmg = d(rng, die) + (w.strBonus ? Math.floor(attrContribution(attacker.attributes.strength) / 2) : 0);
    if (margin <= CONFIG.margin.grazeMax) { dmg = Math.max(1, Math.floor(dmg / 2)); result.quality = 'graze'; }
    else if (margin >= CONFIG.margin.strongMin) { dmg += d(rng, die); result.quality = 'strong'; }
    else result.quality = 'solid';
    result.rawDamage = dmg;

    const arm = armourOf(defender);
    const health = H();
    // Targeted attacks aim at a gap; the location is still rolled for injury purposes.
    result.location = health ? health.rollLocation(rng) : 'torso';
    const cov = health ? health.coverage(defender.armour, result.location) : arm.coverage;
    const covered = FEATURES.coverage ? rng() < cov : cov > 0;
    if (!targeted && covered) {
      const res = FEATURES.damageTypes ? arm.res[damageType] : arm.res.cut;
      result.armourBlocked = Math.min(dmg, res);
      result.protectedLocation = true;
      dmg -= result.armourBlocked;
    }
    result.damage = dmg;
    return result;
  }

  /** Probability one attack wins the opposed check (ties to defender). Useful for choice hints. */
  function hitChance(aRating, dRating) {
    let wins = 0;
    for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) if (a === 20 || (a !== 1 || !CONFIG.nat1Misses) && a + aRating > b + dRating) wins++;
    return wins / 400;
  }

  const api = {
    FEATURES, CONFIG, ARMOUR, WEAPONS,
    makeRng, attrContribution, skillContribution, actionRating,
    attackRating, defenceRating, gapPenalty, resolveAttack, hitChance,
  };

  root.DalsEngine = root.DalsEngine || {};
  root.DalsEngine.combat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
