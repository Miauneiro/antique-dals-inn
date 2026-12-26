// A night's rest against the real engine. Run: node sims/rest.test.js
const assert = require('node:assert/strict');
const bridge = require('../engine/bridge.js');
const rest = require('../rest.js');
const world = { ground: 'forest', hourOf: (c) => c.hour, advanceClock(camp, hrs) { const c = camp.worldClock; const h = c.hour + hrs, d = Math.floor(h / 24); c.day += d; c.hour = h % 24; if (d) bridge.dailyRecovery(camp, d); return d; } };
const hero = (over) => ({ mode: 'story', worldClock: { day: 1, hour: 21 }, hero: Object.assign({ name: 'Dal', hp: 5, maxHp: 28, ac: 12, currency: 14, conditions: [], health: { injuries: [{ location: 'arms', severity: 'severe' }], status: 'active', dyingRounds: 0 } }, over), combat: bridge.emptyCombat() });
const wound = (c) => (c.hero.health.injuries[0] || {}).severity;
const test = (name, fn) => { fn(); console.log('ok    ' + name); };

test('inn: morning, full HP, wound one step better, 2 coins', () => { const c = hero(); rest.night(c, 'safe', bridge, world, () => 0); assert.deepEqual([c.worldClock.day, c.worldClock.hour, c.hero.hp, wound(c), c.hero.currency, c.combat.active], [2, 8, 28, 'moderate', 12, false]); });
test('inn after midnight: wound still heals exactly one step', () => { const c = hero(); c.worldClock.hour = 2; rest.night(c, 'safe', bridge, world); assert.deepEqual([c.worldClock.day, c.worldClock.hour, wound(c)], [1, 8, 'moderate']); });
test('inn is free when the hero cannot pay', () => { const c = hero({ currency: 1 }); rest.night(c, 'safe', bridge, world); assert.equal(c.hero.currency, 1); assert.equal(c.hero.hp, 28); });
test('wild: half of max HP, no cost', () => { const c = hero(); const r = rest.night(c, 'wild', bridge, world, () => 0.99); assert.deepEqual([c.hero.hp, c.hero.currency, c.worldClock.hour, r.foe], [19, 14, 8, '']); });
test('healing never passes max HP', () => { const c = hero({ hp: 27 }); rest.night(c, 'wild', bridge, world, () => 0.99); assert.equal(c.hero.hp, 28); });
test('ambush happens about 1 night in 4 and is never dangerous or deadly', () => {
  let n = 0, seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const N = 400;
  for (let i = 0; i < N; i++) { const c = hero(); if (rest.night(c, 'wild', bridge, world, rng).foe) { n++; assert.ok(c.combat.active); assert.ok(['fair', 'trivial'].includes(bridge.previewThreat(c, c.combat.enemyType, c.combat.enemyRank, 100).tier)); } }
  console.log(`      ${n} ambushes in ${N}`); assert.ok(n > N * 0.17 && n < N * 0.33);
});
test('inns are only where people live', () => { for (const [p, y] of [["Old Greg's Tavern", true], ['Crosshaven Square', true], ['North Fen Road', false], ['Deep Forest Glade', false], ['Ancient Ruins', false]]) assert.equal(rest.hasInn({ currentLocation: p }), y, p); });
console.log('\nall passed');
