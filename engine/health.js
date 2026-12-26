// ============================================================================
// engine/health.js — HP, locations and injuries (v0.5 working baseline)
//
// Four locations: head, torso, arms, legs.
// HP and injuries are separate: HP is overall capacity, injuries are specific
// damage with their own effects. One hit can cost HP and also cause an injury.
// ============================================================================

(function (root) {
  'use strict';

  const FEATURES = {
    injuries: true,         // hits can cause location injuries (recorded for narration)
    injuryPenalties: true,  // injuries lower attack/defence ratings
    dying: true,            // 0 HP can mean dying instead of incapacitated
    bleeding: true,   // severe torso/critical injuries bleed each round
    fatal: true,      // extreme head/torso hits can kill outright
  };

  // d20 hit location for an untargeted hit
  const LOCATIONS = [
    { key: 'head',  from: 1,  to: 2 },   // 10%
    { key: 'torso', from: 3,  to: 12 },  // 50%
    { key: 'arms',  from: 13, to: 16 },  // 20%
    { key: 'legs',  from: 17, to: 20 },  // 20%
  ];

  // Chance the armour actually protects the hit on each location
  const COVERAGE = {
    none:    { head: 0.0, torso: 0.0,  arms: 0.0, legs: 0.0 },
    leather: { head: 0.0, torso: 0.9,  arms: 0.5, legs: 0.5 },
    chain:   { head: 0.3, torso: 0.9,  arms: 0.7, legs: 0.5 },
    plate:   { head: 0.8, torso: 0.95, arms: 0.8, legs: 0.8 },
  };

  const SEVERITY = ['minor', 'moderate', 'severe', 'critical', 'fatal'];

  // Rating penalties per location and severity (attack, defence)
  const PENALTIES = {
    head:  { moderate: [1, 1], severe: [2, 2], critical: [4, 4] },
    torso: { moderate: [0, 1], severe: [1, 2], critical: [3, 3] },
    arms:  { moderate: [1, 0], severe: [3, 1], critical: [5, 2] },
    legs:  { moderate: [0, 1], severe: [1, 3], critical: [2, 5] },
  };

  const BLEED = { torso: { severe: 1, critical: 2 }, head: { critical: 1 }, arms: { critical: 1 }, legs: { critical: 1 } };
  const PENALTY_CAP = 8;
  const FATAL_MULT = 5;          // fatal at 5x threshold (head/torso only)
  const DYING_BLEED = 2;
  const DYING_ROUNDS = 3;        // a dying character dies after this many untreated rounds         // at 0 HP, total bleeding >= this means dying

  const bandOf = (v) => (v <= 10 ? 0 : Math.min(8, Math.floor((v - 1) / 10)));

  function rollLocation(rng) {
    const r = 1 + Math.floor(rng() * 20);
    return LOCATIONS.find((l) => r >= l.from && r <= l.to).key;
  }

  function coverage(armour, location) {
    return (COVERAGE[armour || 'none'] || COVERAGE.none)[location];
  }

  /** Damage needed per severity step. Tougher bodies shrug off more. */
  function injuryThreshold(c) {
    return 3 + bandOf(c.attributes.durability);
  }

  /** Severity from damage after armour. Head hits count 1.5x for severity only. */
  function severityOf(c, damage, location) {
    if (damage <= 0) return null;
    const eff = location === 'head' ? damage * 1.5 : damage;
    const t = injuryThreshold(c);
    if (FEATURES.fatal && (location === 'head' || location === 'torso') && eff >= FATAL_MULT * t) return 'fatal';
    if (eff >= 3 * t) return 'critical';
    if (eff >= 2 * t) return 'severe';
    if (eff >= t) return 'moderate';
    return 'minor';
  }

  function newState(c) {
    return { hp: c.hp, maxHp: c.hp, injuries: [], status: 'active', dyingRounds: 0 };
  }

  /** Total rating penalties from current injuries. Minor injuries have no effect. */
  function penalties(state) {
    let attack = 0, defence = 0;
    if (!FEATURES.injuries || !FEATURES.injuryPenalties || !state) return { attack, defence };
    for (const inj of state.injuries) {
      const p = (PENALTIES[inj.location] || {})[inj.severity];
      if (p) { attack += p[0]; defence += p[1]; }
    }
    return { attack: Math.min(PENALTY_CAP, attack), defence: Math.min(PENALTY_CAP, defence) };
  }

  /** Apply one hit. Returns the events for the AI to narrate. */
  function applyHit(c, state, { damage, location }) {
    const events = [];
    if (state.status === 'dead') return events;
    state.hp = Math.max(0, state.hp - damage);
    const severity = FEATURES.injuries ? severityOf(c, damage, location) : null;
    if (severity && severity !== 'minor') {
      const inj = { id: `inj_${state.injuries.length + 1}`, location, severity, bleeding: (BLEED[location] || {})[severity] || 0 };
      state.injuries.push(inj);
      events.push({ type: 'injury', ...inj });
    }
    if (severity === 'fatal') {
      state.status = 'dead';
      events.push({ type: 'dead', cause: `${location} wound` });
      return events;
    }
    updateStatus(state, events);
    return events;
  }

  /** Bleeding and dying at the end of each round. */
  function endOfRound(state) {
    const events = [];
    if (state.status === 'dead') return events;
    const bleed = FEATURES.bleeding ? state.injuries.reduce((s, i) => s + (i.treated ? 0 : i.bleeding), 0) : 0;
    if (bleed > 0) {
      state.hp = Math.max(0, state.hp - bleed);
      events.push({ type: 'bleeding', amount: bleed, hp: state.hp });
    }
    if (state.status === 'dying') {
      state.dyingRounds++;
      if (state.dyingRounds >= DYING_ROUNDS) { state.status = 'dead'; events.push({ type: 'dead', cause: 'blood loss' }); }
      else events.push({ type: 'dying', roundsLeft: DYING_ROUNDS - state.dyingRounds });
    }
    updateStatus(state, events);
    return events;
  }

  /** 0 HP: dying if bleeding or critically hurt in head/torso, otherwise incapacitated. */
  function updateStatus(state, events) {
    if (state.hp > 0 || state.status !== 'active') return; // announce each status change once
    const bleeding = state.injuries.reduce((s, i) => s + (i.treated ? 0 : i.bleeding), 0);
    const grave = FEATURES.dying && (bleeding >= DYING_BLEED || state.injuries.some((i) => !i.treated &&
      (i.location === 'head' || i.location === 'torso') && i.severity === 'critical'));
    state.status = grave ? 'dying' : 'incapacitated';
    // Every dying event carries the countdown so the player is always told how long they have.
    events.push(grave ? { type: 'dying', roundsLeft: DYING_ROUNDS } : { type: 'incapacitated' });
  }

  /** Basic first aid: stops bleeding and stabilises a dying character. */
  function stabilise(state) {
    state.injuries.forEach((i) => { i.treated = true; });
    if (state.status === 'dying') state.status = 'incapacitated';
  }

  const isOut = (state) => state.status !== 'active';

  const api = {
    FEATURES, LOCATIONS, COVERAGE, PENALTIES, SEVERITY,
    rollLocation, coverage, injuryThreshold, severityOf,
    newState, penalties, applyHit, endOfRound, stabilise, isOut,
  };

  root.DalsEngine = root.DalsEngine || {};
  root.DalsEngine.health = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
