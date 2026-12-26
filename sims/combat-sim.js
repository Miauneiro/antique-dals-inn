// Duel simulation against the real engine. Run: node sims/combat-sim.js
const combat = require('../engine/combat.js');
const health = require('../engine/health.js');
const chars = require('./characters.js');

function duel(x, y, rng, opts = {}) {
  const st = { [x.id]: health.newState(x), [y.id]: health.newState(y) };
  const order = rng() < 0.5 ? [x, y] : [y, x];
  for (let round = 1; round < 300; round++) {
    for (const [att, dfn] of [order, [order[1], order[0]]]) {
      if (health.isOut(st[att.id])) continue;
      const action = { weapon: att.weapon, attack: (opts.attacks || {})[att.id] || att.attack, targeted: (opts.targeted || {})[att.id] };
      const r = combat.resolveAttack(att, dfn, action, { rng, round, attackerState: st[att.id], defenderState: st[dfn.id] });
      if (r.hit) health.applyHit(dfn, st[dfn.id], r);
    }
    health.endOfRound(st[x.id]);
    health.endOfRound(st[y.id]);
    const xOut = health.isOut(st[x.id]), yOut = health.isOut(st[y.id]);
    if (xOut || yOut) {
      const loser = xOut && !yOut ? x : yOut && !xOut ? y : (st[x.id].hp <= st[y.id].hp ? x : y);
      return { winner: loser === x ? y.id : x.id, loser: st[loser.id], winnerState: st[loser === x ? y.id : x.id], round };
    }
  }
  return { winner: null, round: 300 };
}

function run(label, a, b, opts = {}, n = 10000) {
  const rng = combat.makeRng(11);
  let wins = 0; const rounds = []; const fate = { incapacitated: 0, dying: 0, dead: 0 };
  let winnerInjured = 0;
  for (let i = 0; i < n; i++) {
    const r = duel(chars[a], chars[b], rng, opts);
    if (r.winner === a) wins++;
    rounds.push(r.round);
    if (r.loser) fate[r.loser.status]++;
    if (r.winnerState && r.winnerState.injuries.length) winnerInjured++;
  }
  rounds.sort((p, q) => p - q);
  const pct = (v) => `${(100 * v / n).toFixed(0)}%`;
  console.log(`${label.padEnd(34)} ${a} wins ${pct(wins).padStart(4)} | rounds ${String(rounds[n >> 1]).padStart(2)} | loser: out ${pct(fate.incapacitated)}, dying ${pct(fate.dying)}, dead ${pct(fate.dead)} | winner injured ${pct(winnerInjured)}`);
}

const modes = require('../engine/modes.js');

for (const mode of Object.keys(modes.MODES)) {
  modes.applyMode(mode);
  console.log(`\n=== ${modes.MODES[mode].label} mode ===`);
  run('Dal vs Bandit', 'dal', 'bandit');
  run('Dal vs Knight', 'dal', 'knight');
  run('Dal vs Assassin', 'dal', 'assassin');
  run('Assassin vs Knight', 'assassin', 'knight');
  if (combat.FEATURES.targetedAttacks) {
    run('Dal vs Knight (gaps)', 'dal', 'knight', { attacks: { dal: 'thrust' }, targeted: { dal: true } });
    run('Assassin vs Knight (gaps)', 'assassin', 'knight', { targeted: { assassin: true } });
  }
}
