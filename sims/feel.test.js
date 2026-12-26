// feel.js reads one line of the engine's round report; check it against the real engine. Run: node sims/feel.test.js
const assert = require('node:assert/strict');
const bridge = require('../engine/bridge.js');
const { enemyLine, readRound, summary } = require('../feel.js');

const camp = () => ({ mode: 'story', hero: { name: 'Kaelen', hp: 400, maxHp: 400, ac: 12, conditions: [] }, combat: { active: false, enemyName: '', enemyHp: 0, enemyMaxHp: 0 } });
let seed = 7; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const seen = { hit: 0, miss: 0, crit: 0, victory: 0, blocked: 0 };
// starting a fight assesses the threat by simulation (slow), so start each kind once and copy it
const fights = ['bandit', 'knight', 'wolf'].map((enemyType) => { const c = camp(); bridge.startCombat(c, { enemyType, enemyName: 'Ser Aldric' }); return JSON.stringify(c); });
for (let i = 0; i < 4000; i++) {
  const c = JSON.parse(fights[i % 3]); bridge.useCampaign(c);
  const preEngine = JSON.stringify({ hero: c.hero, combat: c.combat });
  const r = bridge.resolveRound(c, 'attack', rng);
  const pa = r.playerAttack;
  const p = { preEngine, engineText: r.promptText, engineOutcome: r.outcome, isCritSuccess: pa.critical === 'success', actionMeta: { isNoRoll: false, success: pa.hit, badge: pa.hit ? `Hit · ${pa.damage} dmg` : 'Miss' } };
  const got = enemyLine(r.promptText, 'Ser Aldric', 'Kaelen');
  if (r.enemyAttack) {
    assert.deepEqual(got, { hit: r.enemyAttack.hit, crit: r.enemyAttack.hit && r.enemyAttack.critical === 'success' }, r.promptText);
    seen[got.crit ? 'crit' : got.hit ? 'hit' : 'miss']++;
  } else assert.equal(got, null);
  const round = readRound(p, c);
  assert.equal(round.mine.hit, pa.hit); assert.equal(round.outcome, r.outcome);
  if (r.outcome === 'victory') { seen.victory++; assert.equal(round.foeHp, 0); }
  if (pa.hit && !round.mine.n) seen.blocked++;
  const line = summary(round, 3);
  assert.ok(line.startsWith('Round 3. ') && !/undefined|NaN/.test(line), line);
}
for (const k of ['hit', 'miss', 'crit']) assert.ok(seen[k] > 0, `never saw ${k}`);
console.log('feel.test.js: ok', seen);
