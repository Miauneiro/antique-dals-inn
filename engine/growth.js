// ============================================================================
// engine/growth.js — Growth by use (v0.8 working baseline)
//
// Per the design docs: level-ups do NOT raise attributes or skills. Skills and
// attributes grow through relevant experience, with diminishing returns.
// Here the experience is a finished fight:
//   - trivial fights teach nothing (anti-farming)
//   - harder fights teach more; losing still teaches, but less
//   - gains shrink as you approach the top (skills) or your natural limit (attributes)
// Base attributes and training are stored separately; effective = base + training.
// ============================================================================

(function (root) {
  'use strict';

  const CONFIG = {
    skillBase: { trivial: 0, fair: 1.0, dangerous: 2.0, deadly: 3.0 },
    attributeShare: 0.3,                     // attributes grow at 30% of the skill rate
    outcome: { victory: 1.0, defeat: 0.5, fled: 0.5 },
    defaultNaturalLimit: 35,                 // well-trained human ceiling (C tier) unless the hero has their own
    skillCap: 100,
  };

  const round1 = (x) => Math.round(x * 10) / 10;
  const round2 = (x) => Math.round(x * 100) / 100;   // stored values keep small gains; display rounds to 1 decimal

  function ensureTraining(profile) {
    profile.training = profile.training || {};
    profile.naturalLimits = profile.naturalLimits || {};
    return profile;
  }

  /** Effective attribute = base + training (reformation and temporary modifiers come later). */
  function effectiveAttributes(profile) {
    const out = {};
    for (const [k, v] of Object.entries(profile.attributes)) out[k] = round2(v + ((profile.training || {})[k] || 0));
    return out;
  }

  /** Which attributes a fight exercises: the weapon's primary/secondary plus reflexes for defence. */
  function exercisedAttributes(profile, weaponIsPierceOnly) {
    const a = effectiveAttributes(profile);
    const heavyPrimary = !weaponIsPierceOnly && a.strength > a.agility ? 'strength' : 'agility';
    const secondary = heavyPrimary === 'strength' ? 'agility' : 'strength';
    // [attribute, share of the attribute growth rate]
    return [[heavyPrimary, 1], [secondary, 0.5], ['reflexes', 0.5]];
  }

  /**
   * Apply growth from one finished fight. Mutates profile; returns the gains for display.
   * tier: trivial | fair | dangerous | deadly ; outcome: victory | defeat | fled
   */
  function fromFight(profile, { tier, outcome, weaponIsPierceOnly = false }) {
    ensureTraining(profile);
    const base = (CONFIG.skillBase[tier] || 0) * (CONFIG.outcome[outcome] ?? 0);
    const gains = { skill: null, attributes: {} };
    if (base <= 0) return gains;

    const skill = profile.weaponSkill;
    const current = profile.skills[skill] || 0;
    const sGain = round2(base * (1 - current / CONFIG.skillCap));
    if (sGain > 0) {
      profile.skills[skill] = round2(Math.min(CONFIG.skillCap, current + sGain));
      gains.skill = { name: skill, gain: sGain, value: profile.skills[skill] };
    }

    const eff = effectiveAttributes(profile);
    for (const [attr, share] of exercisedAttributes(profile, weaponIsPierceOnly)) {
      const limit = profile.naturalLimits[attr] || CONFIG.defaultNaturalLimit;
      const room = Math.max(0, 1 - eff[attr] / limit);
      const g = round2(base * CONFIG.attributeShare * room * share);
      if (g > 0) {
        profile.training[attr] = round2((profile.training[attr] || 0) + g);
        gains.attributes[attr] = g;
      }
    }
    return gains;
  }

  /** Level-up reward per the docs: HP only, by growth profile (Average = 1d6). */
  const HP_DIE = { frail: 4, average: 6, robust: 8 };
  function levelUpHp(profileName = 'average', rng = Math.random) {
    return 1 + Math.floor(rng() * (HP_DIE[profileName] || 6));
  }

  const api = { CONFIG, effectiveAttributes, fromFight, levelUpHp, HP_DIE };

  root.DalsEngine = root.DalsEngine || {};
  root.DalsEngine.growth = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
