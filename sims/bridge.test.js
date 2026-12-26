// Tests for engine/bridge.js against a fake campaign. Run: node sims/bridge.test.js
const assert = require('node:assert/strict');
const bridge = require('../engine/bridge.js');
const combat = require('../engine/combat.js');

const makeCamp = (mode) => ({
  mode,
  hero: { name: 'Kaelen', hp: 22, maxHp: 22, ac: 12, conditions: [] },
  combat: { active: false, enemyName: '', enemyHp: 0, enemyMaxHp: 0 },
});

function fight(camp, enemyType, rng, action = 'attack') {
  bridge.startCombat(camp, { enemyType, enemyName: 'Test Foe' });
  let last;
  for (let i = 0; i < 100 && bridge.inCombat(camp); i++) last = bridge.resolveRound(camp, action, rng);
  return last;
}

const tests = {
  'old campaigns without a mode default to story': () => {
    const camp = makeCamp(undefined);
    assert.equal(bridge.useCampaign(camp), 'story');
  },
  'heroes without a combat profile get the default adventurer': () => {
    const camp = makeCamp('story');
    const h = bridge.heroCombatant(camp);
    assert.equal(h.weapon, 'longsword');
    assert.equal(h.armour, 'leather'); // AC 12
  },
  'starting a fight builds the enemy from the template, not from the AI': () => {
    const camp = makeCamp('story');
    bridge.startCombat(camp, { enemyType: 'knight', enemyName: 'Ser Aldric' });
    assert.equal(camp.combat.enemyName, 'Ser Aldric');
    assert.equal(camp.combat.enemyMaxHp, 30);
    assert.equal(camp.combat.enemy.armour, 'plate');
  },
  'unknown enemy types fall back to a bandit': () => {
    const camp = makeCamp('story');
    bridge.startCombat(camp, { enemyType: 'dragon-god' });
    assert.equal(camp.combat.enemyType, 'bandit');
  },
  'a round writes HP back and gives the AI a result text': () => {
    const camp = makeCamp('story');
    bridge.startCombat(camp, { enemyType: 'bandit' });
    const r = bridge.resolveRound(camp, 'attack', combat.makeRng(3));
    assert.ok(r.promptText.includes('Kaelen attacks'));
    assert.ok(r.promptText.includes('OUTCOME'));
    assert.equal(camp.hero.hp, camp.hero.health.hp);
  },
  'non-attack actions still let the enemy attack': () => {
    const camp = makeCamp('story');
    bridge.startCombat(camp, { enemyType: 'bandit' });
    const r = bridge.resolveRound(camp, 'none', combat.makeRng(4));
    assert.equal(r.playerAttack, null);
    assert.ok(r.enemyAttack);
  },
  'story: 500 lost fights, nobody dies, combat always ends': () => {
    const rng = combat.makeRng(9);
    for (let i = 0; i < 500; i++) {
      const camp = makeCamp('story');
      const r = fight(camp, 'knight', rng);
      assert.notEqual(r.heroStatus, 'dead');
      assert.notEqual(r.heroStatus, 'dying');
      assert.equal(camp.combat.active, false);
    }
  },
  'story: the defeat text says the hero is not killed': () => {
    const rng = combat.makeRng(10);
    let r;
    do { r = fight(makeCamp('story'), 'knight', rng); } while (r.outcome !== 'defeat');
    assert.ok(r.promptText.includes('NOT killed'));
  },
  'realistic: dying shows up in the prompt with rounds left': () => {
    const rng = combat.makeRng(11);
    let r; let tries = 0;
    do { r = fight(makeCamp('realistic'), 'knight', rng); tries++; } while (r.heroStatus !== 'dying' && tries < 2000);
    assert.equal(r.heroStatus, 'dying');
    assert.ok(/DYING: \d round/.test(r.promptText));
  },
  'realistic: three failed stabilisation attempts kill, one success saves': () => {
    const camp = makeCamp('realistic');
    camp.hero.hp = 0;
    camp.hero.health = { hp: 0, maxHp: 22, injuries: [{ location: 'torso', severity: 'critical', bleeding: 2 }], status: 'dying', dyingRounds: 0 };
    assert.equal(bridge.dyingAttempt(camp, false).roundsLeft, 2);
    assert.equal(bridge.dyingAttempt(camp, true).status, 'stabilised');
    const camp2 = makeCamp('realistic');
    camp2.hero.hp = 0;
    camp2.hero.health = { hp: 0, maxHp: 22, injuries: [], status: 'dying', dyingRounds: 0 };
    bridge.dyingAttempt(camp2, false); bridge.dyingAttempt(camp2, false);
    assert.equal(bridge.dyingAttempt(camp2, false).status, 'dead');
  },
  'fights end and stop bleeding': () => {
    const camp = makeCamp('realistic');
    fight(camp, 'bandit', combat.makeRng(12));
    assert.ok((camp.hero.health.injuries || []).every((i) => i.treated));
  },
  'injuries heal one step per day': () => {
    const camp = makeCamp('realistic');
    camp.hero.health = { hp: 22, maxHp: 22, injuries: [{ location: 'arms', severity: 'critical' }, { location: 'legs', severity: 'moderate' }], status: 'active', dyingRounds: 0 };
    bridge.dailyRecovery(camp, 1);
    assert.deepEqual(camp.hero.health.injuries.map((i) => i.severity), ['severe']);
    bridge.dailyRecovery(camp, 2);
    assert.equal(camp.hero.health.injuries.length, 0);
  },
  'story labels have no numbers, realistic labels do': () => {
    const camp = makeCamp('story');
    camp.hero.health = { hp: 22, maxHp: 22, injuries: [{ location: 'arms', severity: 'severe', bleeding: 0 }], status: 'active', dyingRounds: 0 };
    assert.equal(bridge.injuryLabels(camp)[0], 'Arm wound (severe)');
    camp.mode = 'realistic';
    assert.ok(/−3\/−1/.test(bridge.injuryLabels(camp)[0]));
  },
  'healing items raising hero.hp reactivate the health state': () => {
    const camp = makeCamp('story');
    camp.hero.health = { hp: 0, maxHp: 22, injuries: [], status: 'incapacitated', dyingRounds: 0 };
    camp.hero.hp = 10;
    assert.equal(bridge.heroHealth(camp).status, 'active');
  },
  'ranks: an elite is stronger than a veteran, who is stronger than a common enemy': () => {
    const bestiary = require('../engine/bestiary.js');
    const [c, v, e] = ['common', 'veteran', 'elite'].map((r) => bestiary.createEnemy('bandit', null, r));
    assert.ok(c.hp < v.hp && v.hp < e.hp);
    assert.ok(c.skills.maces < v.skills.maces && v.skills.maces < e.skills.maces);
    assert.equal(e.name, 'Bandit chief');
  },
  'ranks: beasts keep their hide, humanoids upgrade armour': () => {
    const bestiary = require('../engine/bestiary.js');
    assert.equal(bestiary.createEnemy('wolf', null, 'elite').armour, 'none');
    assert.equal(bestiary.createEnemy('bandit', null, 'elite').armour, 'chain');
  },
  'ranks: unknown rank falls back to common': () => {
    const bestiary = require('../engine/bestiary.js');
    assert.equal(bestiary.createEnemy('bandit', null, 'legendary').rank, 'common');
  },
  'encounter guide lists every type with three ranks': () => {
    const g = bridge.encounterGuide(makeCamp('story'));
    assert.ok(g.includes('bandit: common=') && g.includes('"Bandit chief"='));
  },
  'a quick fight ends the combat and gives a one-line summary': () => {
    const camp = makeCamp('story');
    bridge.startCombat(camp, { enemyType: 'bandit' });
    const r = bridge.resolveFight(camp, combat.makeRng(8));
    assert.equal(camp.combat.active, false);
    assert.ok(/exchange/.test(r.summary));
    assert.ok(r.promptText.startsWith('- QUICK FIGHT'));
  },
  'hit chance hint is a probability while in combat': () => {
    const camp = makeCamp('story');
    assert.equal(bridge.heroHitChance(camp), null);
    bridge.startCombat(camp, { enemyType: 'bandit' });
    const p = bridge.heroHitChance(camp);
    assert.ok(p > 0 && p < 1);
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log('ok   ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n     ', e.message); }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
