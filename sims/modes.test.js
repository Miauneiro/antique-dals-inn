// Tests for engine/modes.js. Run: node sims/modes.test.js
const assert = require('node:assert/strict');
const combat = require('../engine/combat.js');
const health = require('../engine/health.js');
const modes = require('../engine/modes.js');
const chars = require('./characters.js');

function badDay() {
  const s = health.newState(chars.dal);
  health.applyHit(chars.dal, s, { damage: 13, location: 'torso' }); // critical torso
  health.applyHit(chars.dal, s, { damage: 8, location: 'arms' });   // severe arm
  s.hp = 0; health.endOfRound(s);
  return s;
}

const tests = {
  'unknown mode falls back to story': () => {
    assert.equal(modes.applyMode('nonsense'), 'story');
  },
  'story: injuries are recorded but give no penalties': () => {
    modes.applyMode('story');
    const s = badDay();
    assert.equal(s.injuries.length, 2);
    assert.deepEqual(health.penalties(s), { attack: 0, defence: 0 });
  },
  'story: 0 HP is always incapacitated, never dying': () => {
    modes.applyMode('story');
    assert.equal(badDay().status, 'incapacitated');
  },
  'story: no fatal hits': () => {
    modes.applyMode('story');
    assert.notEqual(health.severityOf(chars.dal, 40, 'head'), 'fatal');
  },
  'story: targeted attacks are off': () => {
    modes.applyMode('story');
    assert.equal(combat.FEATURES.targetedAttacks, false);
  },
  'realistic: same critical wounds leave Dal dying and penalised': () => {
    modes.applyMode('realistic');
    const s = badDay();
    assert.equal(s.status, 'dying');
    assert.ok(health.penalties(s).attack > 0);
  },
  'both modes use the same hit odds': () => {
    modes.applyMode('story');
    const a = combat.attackRating(chars.dal, 'longsword', 'cut');
    modes.applyMode('realistic');
    assert.equal(combat.attackRating(chars.dal, 'longsword', 'cut'), a);
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log('ok   ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n     ', e.message); }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
