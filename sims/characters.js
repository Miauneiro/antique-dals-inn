// Test characters for simulations (illustrative values, not canon stats).
const base = (id, a, skill, extra) => ({
  id,
  attributes: {
    strength: a[0], agility: a[1], speed: a[2], endurance: a[3],
    durability: a[4], reflexes: a[5], senses: a[6],
  },
  skills: { swordsmanship: skill.sword || 0, daggers: skill.daggers || 0, maces: skill.maces || 0 },
  technique: 'none',
  armour: 'none',
  ...extra,
});

module.exports = {
  //                         Str Agi Spd End Dur Ref Sen
  bandit:   base('bandit',   [12, 10, 10, 12, 12,  9, 10], { maces: 18 }, { hp: 16, armour: 'leather', weapon: 'club', attack: 'strike', weaponSkill: 'maces' }),
  dal:      base('dal',      [21, 25, 23, 23, 20, 24, 18], { sword: 42 }, { hp: 22, weapon: 'longsword', attack: 'cut', weaponSkill: 'swordsmanship' }),
  knight:   base('knight',   [34, 18, 16, 30, 32, 22, 16], { sword: 55 }, { hp: 30, armour: 'plate', technique: 'practised', weapon: 'longsword', attack: 'cut', weaponSkill: 'swordsmanship' }),
  assassin: base('assassin', [18, 38, 34, 20, 15, 36, 30], { daggers: 60 }, { hp: 18, armour: 'leather', technique: 'refined', weapon: 'dagger', attack: 'stab', weaponSkill: 'daggers' }),
};
