// Rule tests for engine/health.js. Run: node sims/health.test.js
const assert = require('node:assert/strict');
const health = require('../engine/health.js');
const combat = require('../engine/combat.js');
const chars = require('./characters.js');

const fresh = (c) => health.newState(c);

const tests = {
  'location roll covers only the four locations, torso most common': () => {
    const rng = combat.makeRng(5); const n = { head: 0, torso: 0, arms: 0, legs: 0 };
    for (let i = 0; i < 20000; i++) n[health.rollLocation(rng)]++;
    assert.ok(n.torso > n.arms && n.arms > n.head);
  },
  'Dal threshold is 4 (3 + Durability band 1)': () => {
    assert.equal(health.injuryThreshold(chars.dal), 4);
  },
  'severity steps: 3 minor, 4 moderate, 8 severe, 12 critical on the arm': () => {
    assert.equal(health.severityOf(chars.dal, 3, 'arms'), 'minor');
    assert.equal(health.severityOf(chars.dal, 4, 'arms'), 'moderate');
    assert.equal(health.severityOf(chars.dal, 8, 'arms'), 'severe');
    assert.equal(health.severityOf(chars.dal, 30, 'arms'), 'critical'); // limbs never fatal
  },
  'head counts 1.5x for severity': () => {
    assert.equal(health.severityOf(chars.dal, 6, 'head'), 'severe');
  },
  'minor hits cost HP but leave no injury': () => {
    const s = fresh(chars.dal);
    health.applyHit(chars.dal, s, { damage: 2, location: 'torso' });
    assert.equal(s.hp, 20); assert.equal(s.injuries.length, 0);
  },
  'arm injury lowers attack, leg injury lowers defence': () => {
    const s = fresh(chars.dal);
    health.applyHit(chars.dal, s, { damage: 8, location: 'arms' });
    health.applyHit(chars.dal, s, { damage: 8, location: 'legs' });
    assert.deepEqual(health.penalties(s), { attack: 4, defence: 4 });
  },
  '0 HP without a grave wound = incapacitated, not dead': () => {
    const s = fresh(chars.dal);
    for (let i = 0; i < 11; i++) health.applyHit(chars.dal, s, { damage: 2, location: 'arms' });
    assert.equal(s.status, 'incapacitated');
  },
  'heavy bleeding at 0 HP = dying, dead after 3 rounds untreated': () => {
    const s = fresh(chars.dal);
    health.applyHit(chars.dal, s, { damage: 9, location: 'torso' }); // severe, bleeds 1
    health.applyHit(chars.dal, s, { damage: 9, location: 'torso' }); // severe, bleeds 1 -> total 2
    s.hp = 0; health.endOfRound(s);
    assert.equal(s.status, 'dying');
    health.endOfRound(s); health.endOfRound(s);
    assert.equal(s.status, 'dying');
    health.endOfRound(s);
    assert.equal(s.status, 'dead');
  },
  'stabilising stops bleeding and saves a dying character': () => {
    const s = fresh(chars.dal);
    health.applyHit(chars.dal, s, { damage: 13, location: 'torso' }); // critical, bleeds 2
    s.hp = 0; health.endOfRound(s);
    assert.equal(s.status, 'dying');
    health.stabilise(s); health.endOfRound(s); health.endOfRound(s); health.endOfRound(s);
    assert.equal(s.status, 'incapacitated');
  },
  'one severe torso wound at 0 HP = incapacitated (bleeding 1 is not enough)': () => {
    const s = fresh(chars.dal);
    health.applyHit(chars.dal, s, { damage: 9, location: 'torso' });
    s.hp = 0; health.endOfRound(s);
    assert.equal(s.status, 'incapacitated');
  },
  'dying always reports the rounds left': () => {
    const s = fresh(chars.dal);
    health.applyHit(chars.dal, s, { damage: 13, location: 'torso' });
    s.hp = 0;
    const first = health.endOfRound(s).find((e) => e.type === 'dying');
    assert.equal(first.roundsLeft, 3);
    const next = health.endOfRound(s).find((e) => e.type === 'dying');
    assert.equal(next.roundsLeft, 2);
  },
  'fatal only from extreme head/torso hits': () => {
    assert.equal(health.severityOf(chars.dal, 20, 'torso'), 'fatal');
    assert.equal(health.severityOf(chars.dal, 19, 'torso'), 'critical');
    assert.equal(health.severityOf(chars.dal, 40, 'legs'), 'critical');
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log('ok   ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n     ', e.message); }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
