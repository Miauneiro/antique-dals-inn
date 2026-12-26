// ============================================================================
// rest.js: Make camp. Sleeping at an inn or in the wild until morning.
// Inn: full HP, every wound one step better, 2 coins (free if the hero cannot pay).
// Wild: half of max HP, free, AMBUSH_CHANCE of waking up in a fight.
// Both move the clock to 08:00, so quest deadlines keep running. Wounds in the
// wild only get what a new day already gives (engine/bridge.js dailyRecovery).
// ============================================================================
(function (root) {
  'use strict';
  const INN_COST = 2, MORNING = 8, AMBUSH_CHANCE = 0.25;
  const BEDS = /\binn\b|tavern|town|village|city|hamlet|square|market|\bgates?\b|harbou?r|haven\b|\bport\b|docks?\b|castle|\bkeep\b|manor|abbey|temple|church|farm|waystation/i;
  const PROWLERS = { forest: ['wolf', 'bear', 'bandit'], mountain: ['wolf', 'bear', 'bandit'], hills: ['wolf', 'bandit', 'brute'] };

  const hasInn = (camp) => BEDS.test(camp.currentLocation || '');
  const innPrice = (camp) => (camp.hero.currency >= INN_COST ? INN_COST : 0);
  const hoursToMorning = (hour) => ((MORNING - hour + 24) % 24) || 24;

  /** A foe this hero can face half asleep: a fair one if there is any, else a trivial one, never worse. */
  function pickAmbusher(camp, bridge, ground, rng) {
    const options = [];
    for (const type of PROWLERS[ground] || ['bandit', 'brute', 'wolf']) for (const rank of ['common', 'veteran']) options.push({ enemyType: type, enemyRank: rank, tier: bridge.previewThreat(camp, type, rank, 100).tier });
    const fit = options.filter((o) => o.tier === 'fair'); const pool = fit.length ? fit : options.filter((o) => o.tier === 'trivial');
    return pool.length ? pool[Math.floor(rng() * pool.length)] : null;
  }

  /** Applies one night to the campaign and returns what happened. world: { advanceClock, hourOf, ground }. */
  function night(camp, kind, bridge, world, rng = Math.random) {
    const h = camp.hero, inn = kind === 'safe';
    const paid = inn ? innPrice(camp) : 0; h.currency -= paid;
    const days = world.advanceClock(camp, hoursToMorning(world.hourOf(camp.worldClock)));   // heals wounds once per new day
    if (inn && !days) bridge.dailyRecovery(camp, 1);                                        // asleep after midnight: same bed, same care
    const before = h.hp; h.hp = inn ? h.maxHp : Math.min(h.maxHp, h.hp + Math.ceil(h.maxHp / 2));
    let foe = null;
    if (!inn && rng() < AMBUSH_CHANCE) {
      foe = pickAmbusher(camp, bridge, world.ground, rng);
      if (foe) bridge.startCombat(camp, { enemyType: foe.enemyType, enemyRank: foe.enemyRank, threatDistance: '5 paces away' });
    }
    return { inn, paid, healed: h.hp - before, foe: foe ? camp.combat.enemyName : '' };
  }

  const api = { INN_COST, AMBUSH_CHANCE, hasInn, innPrice, hoursToMorning, pickAmbusher, night };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.DalsRest = api;

  // ---- the screen ---------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  const close = () => $('camp-modal').classList.remove('open');
  function refusal(camp) {
    if (camp.heroDead || camp.hero.hp <= 0) return 'This hero cannot rest now.';
    if (DalsEngine.bridge.inCombat(camp)) return 'You cannot rest in the middle of a fight.';
    if (turnLocked()) return 'Finish your last action first.';
    return '';
  }
  root.openCampModal = function () {
    const camp = getActiveCampaign(); const no = refusal(camp); if (no) { showToast(no); return; }
    const inn = hasInn(camp), price = innPrice(camp); let near = null;
    if (!inn) { try { DalsWorld.placeAll(camp); near = DalsWorld.nearestTown(camp, DalsWorld.curLoc(camp)); } catch (e) { near = null; } }
    $('rest-inn').disabled = !inn;
    $('rest-inn-note').textContent = inn ? `Full health, wounds ease. ${price ? `${price} ${camp.hero.currencyName}.` : 'Free: you cannot pay.'}`
      : near ? `No inn here. Nearest: ${near.loc.name}, ${DalsWorld.fmtHours(near.hours)}.` : 'No inn here.';
    $('rest-wild-note').textContent = `Half your health. Free. ${Math.round(AMBUSH_CHANCE * 100)}% chance of an ambush.`;
    const late = DalsWorld.risksOnArrival(camp, hoursToMorning(DalsWorld.hourOf(camp.worldClock)));
    $('rest-late').textContent = late.length ? `Sleeping until morning misses: ${late.join(', ')}.` : ''; $('rest-late').hidden = !late.length;
    $('camp-modal').classList.add('open');
  };
  root.executeRestAction = async function (kind) {
    const camp = getActiveCampaign(); const no = refusal(camp) || (kind === 'safe' && !hasInn(camp) ? 'There is no inn here.' : '');
    close(); if (no) { showToast(no); return; }
    switchTab('story');
    const action = kind === 'safe' ? 'Sleep at the inn until morning.' : 'Make camp in the wild and sleep until morning.';
    await prepareAndExecuteTurn(action, 'No Roll', 'No Roll', 0, null, 'none', () => {
      const place = DalsWorld.curLoc(camp);
      const r = night(camp, kind, DalsEngine.bridge, { advanceClock: DalsWorld.advanceClock, hourOf: DalsWorld.hourOf, ground: place && place.terrain });
      const c = camp.worldClock;
      showToast(r.foe ? `Ambush! ${r.foe}` : `Rested: +${r.healed} HP${r.paid ? `, -${r.paid} ${camp.hero.currencyName}` : ''}`);
      return `${action} [ENGINE: the night is already resolved. It is now Day ${c.day}, ${c.timeOfDay}. HP and coins are already updated: set hpDelta=0 and currencyDelta=0. ${r.foe
        ? `The camp is attacked at first light by ${r.foe} and the fight is active: keep combatActive=true, narrate the waking and the threat, no blows yet, and offer an attack choice.`
        : 'Nothing attacked. Narrate the night briefly, then the morning and what has changed.'}]`;
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
