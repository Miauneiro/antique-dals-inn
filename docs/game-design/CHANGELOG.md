# Changelog

## 0.1 — Initial design-document set

- Created initial documentation structure.
- Captured agreed core design principles and AI/engine boundary.
- Recorded character development, four power systems and Dal's character foundation.
- Recorded current combat direction, including agreed health/injury/location/death choices.
- Marked provisional formulas, scales and unresolved rules explicitly as proposals or open questions.

## 0.2 — Character scale and combat-resolution update

- Replaced the earlier assumption that 50 represented an ordinary human attribute level. Ordinary human starting attributes are generally around 5–10; Dal's well-trained physical attributes are around 20.
- Added a provisional attribute benchmark extending from ordinary humans to extraordinary beings. The scale remains 1–100, and benchmark descriptions require testing.
- Clarified that Dal has an athletic, balanced physique: strong, flexible, agile and conditioned, not weak because he is not bulky.
- Recorded that Dal received several years of regular sword training from his father.
- Recorded that Dal carries his father's pretty good sword. Its exact type, origin, construction and any special properties remain unknown.
- Established d20 as the universal resolution die. d20 opposed checks are the current combat direction; 2d10 was considered but is not the current default because the user values dramatic extreme-luck outcomes.
- Added natural 1 / natural 20 critical-result direction, with contextual limits: impossible actions do not become possible automatically, and a critical hit does not automatically kill.
- Kept the 0–20 action-rating framework and opposed combat checks provisional pending formula and encounter testing.
- Marked earlier attribute rank bands and earlier illustrative combat conversion formulas as superseded or unvalidated where appropriate.

## 0.3 — Character progression and system consolidation

- Expanded character development documentation to include Character XP, character levels and level-up rewards.
- Recorded that Character XP can be earned through combat, exploration, quests, social interaction, knowledge, survival, personal development and meaningful cultivation achievements.
- Established the distinction that meaningful cultivation progress may award Character XP, but Character XP does not directly increase cultivation mastery or grant breakthroughs.
- Added provisional XP reward categories and a proposed character-level XP progression curve. Numerical values remain subject to testing.
- Added proposed HP growth profiles and clarified that level-ups do not automatically heal injuries or grant attribute, skill or cultivation increases.
- Introduced a first-pass talent system, including proposed acquisition milestones, talent ranks and a catalogue of 24 talents. Individual talent effects remain proposals until defined and accepted.
- Expanded the distinction between attributes, skills, techniques, talents, physical development and supernatural cultivation.
- Added discipline-specific instructor ranks and provisional teaching ceilings. Instructor qualification remains separate from personal combat strength and practitioner progression.
- Consolidated the four power systems, including the agreed names of the nine Aura Realms and the distinction between Aegis and Dominion.
- Reaffirmed that supernatural cultivation does not automatically improve physical attributes, and that physical training, Body Reformation and cultivation are separate systems.
- Consolidated the current combat direction, retaining d20 resolution and the previously agreed health, injury, body-location and contextual-death principles.
- Kept proposed formulas, reward values, talent mechanics, teaching ceilings and combat calculations explicitly provisional pending implementation and testing.

## 0.4 — First tested combat baseline

- Kept the linear 0–20 action-rating conversion after testing it against a square-root alternative.
- Agreed a four-part v1 armour model: resistance by damage type, coverage, encumbrance and targeted attacks. Durability deferred.
- Agreed a skill-dependent targeted-attack penalty: `max(1, 6 − skill contribution)`.
- Agreed a balance target: a level-1 hero beats a veteran knight in plate roughly 5–15% of the time.
- Added `engine/combat.js` (rules, feature flags, reproducible RNG) and `sims/` (duel simulation and rule tests). Not wired into the app yet.

## 0.5 — HP, locations and injuries

- Simplified v1 locations to head, torso, arms and legs, with per-location armour coverage.
- Added injury severity from damage versus a Durability-based threshold, with rating penalties and bleeding.
- Defined zero HP: incapacitated by default; dying with heavy bleeding or a critical head/torso wound; death after 3 untreated dying rounds or from a fatal hit.
- Added `engine/health.js` and `sims/health.test.js`; the duel simulation now tracks injuries and how fighters fall.


## 0.6 — Game modes

- Agreed two modes inside the same game: Story (default) and Realistic, chosen per campaign and locked.
- Story mode keeps the same odds but makes injuries descriptive only, with no bleeding, dying or fatal hits.
- Added `engine/modes.js` and `sims/modes.test.js`; the duel simulation now runs both modes.
- Recorded the principle that the AI receives results, never the rulebook.


## 0.7 — Engine in the turn loop

- Fixed `ai.js`, which had never parsed (raw line breaks in strings, corrupted regexes), and the `CHOICE_ITEM_SCHEMA` load-order error. The app now loads without errors.
- The AI picks an enemy template; the engine builds the enemy and owns all combat HP, damage and injuries.
- Choices carry `combatAction`; attacks are resolved by the engine and show their real hit chance.
- Game mode is chosen at campaign creation (Story default, Realistic optional) and locked.
- Realistic dying uses the death-save modal as a stabilisation countdown; a dead hero can only be rewound.
- Injuries appear in the status strip (words only in Story; penalties and bleeding in Realistic).
- Added `engine/bestiary.js`, `engine/bridge.js`, `sims/bridge.test.js` and `sims/e2e_browser.py`.
- Provisional: injuries heal one step per day; bleeding stops after a fight.


## 0.8 — Threat assessment and growth by use

- Added `engine/threat.js`: the engine simulates each fight 200 times and classifies it as trivial, fair, dangerous or deadly. Enemies do not scale with level.
- The AI gets an encounter guide with the tier of every enemy type; the combat HUD shows the tier.
- Added `engine/growth.js`: weapon skill and attributes grow from non-trivial fights, with diminishing returns and natural limits. Level-ups do not raise attributes or skills (per character-development §9.2).
- Growth from a fight is shown as a toast and passed to the AI to narrate.
- Added `sims/growth.test.js` and `sims/growth-sim.js` (campaign pacing).


## 0.9 — Enemy ranks and trivial fights

- Each enemy type has fixed common, veteran and elite ranks (for example bandit, veteran bandit, bandit chief). The AI picks the rank; enemies never scale to the hero.
- The encounter guide gives the threat tier of every type at every rank.
- Trivial fights follow a new setting: resolve automatically in one line (default), offer a quick finish, or always fight.
- Added rank and quick-fight tests to `sims/bridge.test.js`.
