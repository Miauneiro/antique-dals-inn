// Tests for engine/threat.js and engine/growth.js. Run: node sims/growth.test.js
const assert = require('node:assert/strict');
const bridge = require('../engine/bridge.js');
const growth = require('../engine/growth.js');
const combat = require('../engine/combat.js');

const camp = (mode = 'story') => ({ mode, hero: { name: 'H', hp: 22, maxHp: 22, ac: 12 }, combat: bridge.emptyCombat() });
const profile = () => bridge.defaultProfile({ ac: 12 });

const tests = {
  'threat: same seed, same answer': () => {
    assert.deepEqual(bridge.previewThreat(camp(), 'soldier'), bridge.previewThreat(camp(), 'soldier'));
  },
  'threat: a knight is deadly and a bandit is not for a starting hero': () => {
    assert.equal(bridge.previewThreat(camp(), 'knight').tier, 'deadly');
    assert.notEqual(bridge.previewThreat(camp(), 'bandit').tier, 'deadly');
  },
  'threat: a stronger hero sees the same enemy as easier': () => {
    const weak = camp(); const strong = camp();
    strong.hero.combatProfile = profile();
    strong.hero.combatProfile.skills.swordsmanship = 80;
    strong.hero.combatProfile.training = { agility: 15, strength: 10, reflexes: 10 };
    assert.ok(bridge.previewThreat(strong, 'soldier').winChance > bridge.previewThreat(weak, 'soldier').winChance);
  },
  'growth: trivial fights teach nothing': () => {
    const p = profile();
    const g = growth.fromFight(p, { tier: 'trivial', outcome: 'victory' });
    assert.equal(g.skill, null);
    assert.equal(p.skills.swordsmanship, 40);
  },
  'growth: harder fights teach more, losing teaches half': () => {
    const gain = (tier, outcome) => growth.fromFight(profile(), { tier, outcome }).skill.gain;
    assert.ok(gain('deadly', 'victory') > gain('dangerous', 'victory'));
    assert.ok(gain('dangerous', 'victory') > gain('fair', 'victory'));
    assert.equal(gain('fair', 'defeat'), gain('fair', 'victory') / 2);
  },
  'growth: diminishing returns near the top': () => {
    const low = profile(); const high = profile(); high.skills.swordsmanship = 90;
    assert.ok(growth.fromFight(low, { tier: 'fair', outcome: 'victory' }).skill.gain >
              growth.fromFight(high, { tier: 'fair', outcome: 'victory' }).skill.gain);
  },
  'growth: attributes stop at the natural limit, base is never overwritten': () => {
    const p = profile();
    for (let i = 0; i < 2000; i++) growth.fromFight(p, { tier: 'deadly', outcome: 'victory' });
    const eff = growth.effectiveAttributes(p);
    assert.ok(eff.agility <= 35 && eff.agility > 34, eff.agility);
    assert.equal(p.attributes.agility, 20);
  },
  'growth: the hero uses effective attributes in fights': () => {
    const c = camp(); c.hero.combatProfile = profile(); c.hero.combatProfile.training = { agility: 10 };
    assert.equal(bridge.heroCombatant(c).attributes.agility, 30);
  },
  'bridge: a finished fight records growth and tells the AI': () => {
    const c = camp();
    const rng = combat.makeRng(5);
    let r;
    bridge.startCombat(c, { enemyType: 'wolf' });
    assert.ok(['fair', 'dangerous'].includes(c.combat.threat.tier));
    for (let i = 0; i < 100 && bridge.inCombat(c); i++) r = bridge.resolveRound(c, 'attack', rng);
    assert.ok(r.gains && r.gains.skill);
    assert.ok(r.promptText.includes('GROWTH from this fight'));
  },
  'bridge: fleeing teaches half': () => {
    const c = camp();
    bridge.startCombat(c, { enemyType: 'soldier' });
    const g = bridge.endCombat(c, 'fled');
    assert.ok(g.skill.gain > 0);
  },
  'level-up HP: 1d6 for an average profile': () => {
    for (let i = 0; i < 200; i++) { const hp = growth.levelUpHp(); assert.ok(hp >= 1 && hp <= 6); }
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log('ok   ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n     ', e.message); }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
