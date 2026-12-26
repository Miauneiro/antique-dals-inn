// Rule tests for engine/combat.js. Run: node sims/combat.test.js
const assert = require('node:assert/strict');
const combat = require('../engine/combat.js');
const chars = require('./characters.js');

const tests = {
  'attribute bands: 10 -> 0, 11 -> 1, 100 -> 8': () => {
    assert.equal(combat.attrContribution(10), 0);
    assert.equal(combat.attrContribution(11), 1);
    assert.equal(combat.attrContribution(100), 8);
  },
  'skill bands: 42 -> 3, 100 -> 6': () => {
    assert.equal(combat.skillContribution(42), 3);
    assert.equal(combat.skillContribution(100), 6);
  },
  'ratings never leave 0–20': () => {
    const god = { attributes: { reflexes: 100, agility: 100, strength: 100 }, skills: { s: 100 } };
    assert.equal(combat.actionRating(god, { primary: 'reflexes', secondary: 'agility', skill: 's', technique: 'mastered', modifier: 10 }), 20);
    assert.equal(combat.actionRating(god, { primary: 'reflexes', secondary: 'agility', skill: 's', modifier: -50 }), 0);
  },
  'gap penalty depends on skill (assassin 2, Dal 3, bandit 5)': () => {
    assert.equal(combat.gapPenalty(chars.assassin, 'daggers'), 2);
    assert.equal(combat.gapPenalty(chars.dal, 'swordsmanship'), 3);
    assert.equal(combat.gapPenalty(chars.bandit, 'maces'), 5);
  },
  'plate encumbrance lowers defence by 2': () => {
    const unarmoured = { ...chars.knight, armour: 'none' };
    assert.equal(combat.defenceRating(unarmoured) - combat.defenceRating(chars.knight), 2);
  },
  'same seed gives the same result (replayable)': () => {
    const act = { weapon: 'longsword', attack: 'cut' };
    const a = combat.resolveAttack(chars.dal, chars.knight, act, { rng: combat.makeRng(42) });
    const b = combat.resolveAttack(chars.dal, chars.knight, act, { rng: combat.makeRng(42) });
    assert.deepEqual(a, b);
  },
  'damage is never negative and a miss deals 0': () => {
    const rng = combat.makeRng(1);
    for (let i = 0; i < 5000; i++) {
      const r = combat.resolveAttack(chars.bandit, chars.knight, { weapon: 'club', attack: 'strike' }, { rng });
      assert.ok(r.damage >= 0);
      if (!r.hit) assert.equal(r.damage, 0);
    }
  },
  'targeted flag is ignored while the feature is off': () => {
    combat.FEATURES.targetedAttacks = false;
    const r = combat.resolveAttack(chars.dal, chars.knight, { weapon: 'longsword', attack: 'thrust', targeted: true }, { rng: combat.makeRng(3) });
    assert.equal(r.action.targeted, false);
  },
  'hitChance: equal ratings is just under 50%': () => {
    const p = combat.hitChance(10, 10);
    assert.ok(p > 0.45 && p < 0.5, p);
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log('ok   ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n     ', e.message); }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
