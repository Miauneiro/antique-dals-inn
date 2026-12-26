// ============================================================================
// engine/threat.js — How dangerous is this enemy for this hero right now?
//
// Runs the real duel rules many times (milliseconds) from the current state,
// then classifies the fight. Used to decide what is a challenge, what can be
// narrated in one line, and how much a fight teaches.
// ============================================================================

(function (root) {
  'use strict';

  function E() {
    if (root.DalsEngine && root.DalsEngine.combat && root.DalsEngine.health) return root.DalsEngine;
    return { combat: require('./combat.js'), health: require('./health.js') };
  }

  const TIERS = ['trivial', 'fair', 'dangerous', 'deadly'];

  const CONFIG = {
    samples: 200,
    trivialWin: 0.95,        // hero wins at least this often...
    trivialHpLoss: 0.15,     // ...and loses at most this share of HP on average
    fairWin: 0.40,           // 40–95% → fair
    dangerousWin: 0.10,      // 10–40% → dangerous, below → deadly
    maxRounds: 60,
  };

  const clone = (o) => JSON.parse(JSON.stringify(o));

  function simulate(hero, heroState, enemy, enemyState, rng) {
    const { combat, health } = E();
    const hs = clone(heroState);
    const es = clone(enemyState);
    for (let round = 1; round <= CONFIG.maxRounds; round++) {
      // Hero acts first in the simulation (the player is the one choosing to strike).
      const a = combat.resolveAttack(hero, enemy, { weapon: hero.weapon, attack: hero.attack }, { rng, round, attackerState: hs, defenderState: es });
      if (a.hit) health.applyHit(enemy, es, a);
      if (!health.isOut(es)) {
        const b = combat.resolveAttack(enemy, hero, { weapon: enemy.weapon, attack: enemy.attack }, { rng, round, attackerState: es, defenderState: hs });
        if (b.hit) health.applyHit(hero, hs, b);
      }
      health.endOfRound(hs);
      health.endOfRound(es);
      if (health.isOut(hs) || health.isOut(es)) return { heroWon: !health.isOut(hs), hpLoss: (heroState.hp - hs.hp) / Math.max(1, heroState.maxHp), rounds: round };
    }
    return { heroWon: false, hpLoss: (heroState.hp - hs.hp) / Math.max(1, heroState.maxHp), rounds: CONFIG.maxRounds };
  }

  /**
   * Assess a fight from the current states. Deterministic for a given seed.
   * Returns { tier, winChance, avgHpLoss, medianRounds }.
   */
  function assess(hero, heroState, enemy, enemyState, seed = 1, samples = CONFIG.samples) {
    const rng = E().combat.makeRng(seed);
    let wins = 0, loss = 0; const rounds = [];
    const winLoss = [];
    for (let i = 0; i < samples; i++) {
      const r = simulate(hero, heroState, enemy, enemyState, rng);
      if (r.heroWon) { wins++; winLoss.push(r.hpLoss); }
      loss += r.hpLoss;
      rounds.push(r.rounds);
    }
    rounds.sort((a, b) => a - b);
    const winChance = wins / samples;
    const avgHpLoss = loss / samples;
    let tier;
    if (winChance >= CONFIG.trivialWin && avgHpLoss <= CONFIG.trivialHpLoss) tier = 'trivial';
    else if (winChance >= CONFIG.fairWin) tier = 'fair';
    else if (winChance >= CONFIG.dangerousWin) tier = 'dangerous';
    else tier = 'deadly';
    // Typical HP cost of a won fight, for narrating trivial fights in one line.
    winLoss.sort((a, b) => a - b);
    const typicalWinHpLoss = winLoss.length ? winLoss[winLoss.length >> 1] : avgHpLoss;
    return { tier, winChance, avgHpLoss, typicalWinHpLoss, medianRounds: rounds[rounds.length >> 1] };
  }

  const api = { TIERS, CONFIG, assess };

  root.DalsEngine = root.DalsEngine || {};
  root.DalsEngine.threat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
