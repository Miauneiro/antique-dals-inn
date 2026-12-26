// Campaign pacing: how fast does a hero grow if they keep picking fair fights?
// Run: node sims/growth-sim.js
const bridge = require('../engine/bridge.js');
const combat = require('../engine/combat.js');
const bestiary = require('../engine/bestiary.js');

const FIGHTS = 120;
const ABBR = { trivial: 'T', fair: 'F', dangerous: 'D', deadly: 'X' };
const rng = combat.makeRng(21);

for (const mode of ['story', 'realistic']) {
  const camp = { mode, hero: { name: 'Hero', hp: 22, maxHp: 22, ac: 12 }, combat: bridge.emptyCombat() };
  const log = [];
  let wins = 0, losses = 0;
  const tiersSeen = {};
  for (let f = 1; f <= FIGHTS; f++) {
    // The "AI" picks a fair enemy if one exists, otherwise the weakest dangerous one.
    const options = bestiary.KEYS.map((k) => ({ k, a: bridge.previewThreat(camp, k) }));
    const fair = options.filter((o) => o.a.tier === 'fair');
    const pick = (fair.length ? fair : options.filter((o) => o.a.tier !== 'trivial')).sort((x, y) => y.a.winChance - x.a.winChance)[0];
    bridge.startCombat(camp, { enemyType: pick.k });
    tiersSeen[camp.combat.threat.tier] = (tiersSeen[camp.combat.threat.tier] || 0) + 1;
    let r;
    for (let i = 0; i < 100 && bridge.inCombat(camp); i++) r = bridge.resolveRound(camp, 'attack', rng);
    if (r.outcome === 'victory') wins++; else losses++;
    // Full rest between fights; injuries fade over a few days.
    camp.hero.hp = camp.hero.maxHp; bridge.dailyRecovery(camp, 3); bridge.heroHealth(camp);
    if ([1, 20, 50, 80, 120].includes(f)) {
      const p = camp.hero.combatProfile;
      const eff = require('../engine/growth.js').effectiveAttributes(p);
      const tiers = bestiary.KEYS.map((k) => `${k}:${ABBR[bridge.previewThreat(camp, k).tier]}`).join(' ');
      log.push(`after ${String(f).padStart(3)} fights | sword ${p.skills.swordsmanship.toFixed(1)} | str ${eff.strength.toFixed(1)} agi ${eff.agility.toFixed(1)} ref ${eff.reflexes.toFixed(1)} | ${tiers}`);
    }
  }
  console.log(`\n=== ${mode} (${wins} won, ${losses} lost; fights by tier ${JSON.stringify(tiersSeen)}) ===`);
  console.log('start: sword 40 | str 20 agi 20 ref 20');
  log.forEach((l) => console.log(l));
}
console.log('\nT trivial, F fair, D dangerous, X deadly');
