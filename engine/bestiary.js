// ============================================================================
// engine/bestiary.js — Enemy templates (v0.7 working baseline)
//
// The AI never invents enemy stats or HP. When a fight starts it picks the
// closest template by key and gives the enemy a name; the engine builds the
// stats from the template. Values are illustrative and tunable.
// ============================================================================

(function (root) {
  'use strict';

  //            Str Agi Spd End Dur Ref Sen
  const a = (s, ag, sp, e, du, r, se) => ({ strength: s, agility: ag, speed: sp, endurance: e, durability: du, reflexes: r, senses: se });

  const TEMPLATES = {
    bandit: {
      label: 'Bandit / thug', hp: 16, attributes: a(12, 10, 10, 12, 12, 9, 10),
      skills: { maces: 18 }, weaponSkill: 'maces', weapon: 'club', attack: 'strike', armour: 'leather', technique: 'none',
    },
    soldier: {
      label: 'Trained soldier / guard', hp: 22, attributes: a(22, 18, 16, 22, 20, 18, 14),
      skills: { spears: 40 }, weaponSkill: 'spears', weapon: 'spear', attack: 'thrust', armour: 'chain', technique: 'learned',
    },
    knight: {
      label: 'Veteran knight in plate', hp: 30, attributes: a(34, 18, 16, 30, 32, 22, 16),
      skills: { swordsmanship: 55 }, weaponSkill: 'swordsmanship', weapon: 'longsword', attack: 'cut', armour: 'plate', technique: 'practised',
    },
    assassin: {
      label: 'Assassin / duelist', hp: 18, attributes: a(18, 38, 34, 20, 15, 36, 30),
      skills: { daggers: 60 }, weaponSkill: 'daggers', weapon: 'dagger', attack: 'stab', armour: 'leather', technique: 'refined',
    },
    wolf: {
      label: 'Wolf / wild hound', hp: 14, attributes: a(18, 30, 40, 25, 15, 30, 40),
      skills: { natural: 35 }, weaponSkill: 'natural', weapon: 'fangs', attack: 'bite', armour: 'none', technique: 'none',
    },
    bear: {
      label: 'Bear / large beast', hp: 40, attributes: a(60, 14, 20, 45, 45, 16, 25),
      skills: { natural: 30 }, weaponSkill: 'natural', weapon: 'claws', attack: 'rake', armour: 'leather', technique: 'none',
    },
    brute: {
      label: 'Brute / ogre / heavy warrior', hp: 34, attributes: a(45, 12, 12, 35, 38, 12, 12),
      skills: { axes: 35 }, weaponSkill: 'axes', weapon: 'axe', attack: 'chop', armour: 'leather', technique: 'none',
    },
  };

  // Beasts do not put on better armour as they rank up.
  const BEASTS = ['wolf', 'bear'];

  // Ranks within a type: the same kind of enemy, more experienced. Fixed values, never scaled to the hero.
  const RANKS = {
    common:  { attributes: 0,  skill: 0,  technique: 0, hpMult: 1.0,  armour: 0 },
    veteran: { attributes: 8,  skill: 15, technique: 1, hpMult: 1.25, armour: 1 },
    elite:   { attributes: 16, skill: 30, technique: 2, hpMult: 1.5,  armour: 1 },
  };
  const RANK_KEYS = Object.keys(RANKS);

  const RANK_NAMES = {
    bandit:   { veteran: 'Veteran bandit',  elite: 'Bandit chief' },
    soldier:  { veteran: 'Veteran soldier', elite: 'Sergeant' },
    knight:   { veteran: 'Veteran knight',  elite: 'Knight champion' },
    assassin: { veteran: 'Seasoned assassin', elite: 'Master assassin' },
    wolf:     { veteran: 'Large wolf',      elite: 'Alpha wolf' },
    bear:     { veteran: 'Old bear',        elite: 'Great bear' },
    brute:    { veteran: 'Veteran brute',   elite: 'Warlord brute' },
  };

  const TECHNIQUES = ['none', 'learned', 'practised', 'refined', 'mastered'];
  const ARMOURS = ['none', 'leather', 'chain', 'plate'];

  const KEYS = Object.keys(TEMPLATES);
  const DEFAULT_TEMPLATE = 'bandit';

  function rankLabel(key, rank) {
    const t = TEMPLATES[key] ? key : DEFAULT_TEMPLATE;
    if (!RANKS[rank] || rank === 'common') return TEMPLATES[t].label.split(' / ')[0];
    return RANK_NAMES[t][rank];
  }

  /** Build an enemy from a template key and rank. Unknown keys fall back to a bandit, unknown ranks to common. */
  function createEnemy(key, name, rank = 'common') {
    const k = TEMPLATES[key] ? key : DEFAULT_TEMPLATE;
    const r = RANKS[rank] ? rank : 'common';
    const t = TEMPLATES[k];
    const d = RANKS[r];
    const attributes = {};
    for (const [a, v] of Object.entries(t.attributes)) attributes[a] = v + d.attributes;
    const skills = {};
    for (const [sk, v] of Object.entries(t.skills)) skills[sk] = Math.min(100, v + d.skill);
    const tech = TECHNIQUES[Math.min(TECHNIQUES.length - 1, TECHNIQUES.indexOf(t.technique) + d.technique)];
    const armour = BEASTS.includes(k) ? t.armour : ARMOURS[Math.min(ARMOURS.length - 1, ARMOURS.indexOf(t.armour) + d.armour)];
    return {
      id: 'enemy',
      name: name || rankLabel(k, r),
      template: k,
      rank: r,
      hp: Math.round(t.hp * d.hpMult),
      attributes,
      skills,
      weaponSkill: t.weaponSkill,
      weapon: t.weapon,
      attack: t.attack,
      armour,
      technique: tech,
    };
  }

  const api = { TEMPLATES, KEYS, RANKS, RANK_KEYS, DEFAULT_TEMPLATE, rankLabel, createEnemy };

  root.DalsEngine = root.DalsEngine || {};
  root.DalsEngine.bestiary = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
