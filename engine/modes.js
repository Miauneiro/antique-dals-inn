// ============================================================================
// engine/modes.js — Game modes (presets over the same engine)
//
// A mode is chosen when a campaign is created and is locked for that campaign.
// Modes only switch FEATURES flags; the core rules (action rating, armour,
// hit chance) are the same in every mode.
// In the browser, load after combat.js and health.js.
// ============================================================================

(function (root) {
  'use strict';

  const MODES = {
    story: {
      label: 'Story',
      description: 'Same combat odds. Injuries are descriptive only, no bleeding or dying; losing a fight means being knocked out or captured.',
      combat: { damageTypes: true, coverage: true, encumbrance: true, fatigue: false, targetedAttacks: false },
      health: { injuries: true, injuryPenalties: false, bleeding: false, dying: false, fatal: false },
    },
    realistic: {
      label: 'Realistic',
      description: 'Injuries weaken you, wounds bleed, and a bad fight can kill. Aiming for armour gaps is available.',
      combat: { damageTypes: true, coverage: true, encumbrance: true, fatigue: false, targetedAttacks: true },
      health: { injuries: true, injuryPenalties: true, bleeding: true, dying: true, fatal: true },
    },
  };

  const DEFAULT_MODE = 'story';

  function engine() {
    if (root.DalsEngine && root.DalsEngine.combat && root.DalsEngine.health) return root.DalsEngine;
    return { combat: require('./combat.js'), health: require('./health.js') };
  }

  /** Apply a mode's flags to the engine. Call once when a campaign is loaded. */
  function applyMode(name) {
    const mode = MODES[name] || MODES[DEFAULT_MODE];
    const { combat, health } = engine();
    Object.assign(combat.FEATURES, mode.combat);
    Object.assign(health.FEATURES, mode.health);
    return MODES[name] ? name : DEFAULT_MODE;
  }

  const api = { MODES, DEFAULT_MODE, applyMode };

  root.DalsEngine = root.DalsEngine || {};
  root.DalsEngine.modes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
