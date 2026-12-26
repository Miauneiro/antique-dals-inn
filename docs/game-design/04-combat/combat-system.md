# Combat System

**Status:** Mixed — foundational architecture agreed; numerical rules provisional/open  
**Version:** 0.9

## 1. Design goals

Combat should:

- Resolve actions consistently through deterministic rules.
- Use character attributes, skills, techniques, equipment and circumstances.
- Allow skill and tactics to matter alongside raw power.
- Distinguish attack success, damage and secondary effects.
- Produce meaningful injuries and consequences.
- Avoid making armour, healing or high-level powers automatically decisive.
- Preserve the possibility of dramatic outcomes through luck without allowing luck to override physical possibility or established rules.
- Remain engaging as a game rather than becoming unnecessarily detailed simulation.

The AI Game Master narrates outcomes. The game engine calculates and validates mechanics.

The AI may interpret the player's intended action and propose a suitable mechanical action. The engine determines whether the action is possible, calculates the relevant ratings, resolves the dice and applies the consequences.

## 2. Combat resolution

### 2.1 Resolution die and opposed checks

**Agreed direction**

- The d20 is the universal resolution die for DAL's Inn, including combat and non-combat checks.
- Combat currently uses opposed d20 checks: attacker and defender each roll a d20 and add their respective action ratings.
- The higher total wins the exchange.
- A tie should favour the defender or produce a stalemate, depending on the action; exact tie handling remains open.
- Action ratings are derived from relevant attributes, skills, techniques and circumstances. They are not independent character statistics.
- The design aims to preserve meaningful character capability while allowing dramatic luck and unexpected reversals.
- A successful attack check and the resulting damage are separate calculations.

**Current proposed form:**

`attacker total = d20 + attack rating`

`defender total = d20 + defence rating`

`combat margin = attacker total - defender total`

A positive margin means the attacker's action wins the opposed check; a negative margin means the defender wins. A tie is resolved according to the action and should not automatically award the attacker a hit.

**Proposed action-rating range:** 0–20.

Relevant attributes, skills, techniques and circumstances contribute according to the action. Exact conversion tables, weights, caps and attribute combinations are not final.

### 2.2 Character attributes and action ratings

Characters have underlying physical attributes on a proposed 1–100 numerical scale. Skills and other capabilities are represented separately.

The 0–20 action rating is a derived value used for a particular action. It is not another permanent character attribute.

For example, attacking with a sword may consider:

- Relevant physical attributes.
- Swordsmanship skill.
- The technique being used.
- Weapon characteristics.
- Positioning and distance.
- Injuries, fatigue and other conditions.
- Relevant supernatural reinforcement, where applicable.

Defending against the same attack may use a different combination of attributes, skills, techniques and circumstances.

The same character may therefore have different action ratings for different actions.

**Important:** Do not simply add every relevant statistic together. The calculation must avoid double-counting capabilities that overlap. The contribution of each input depends on the action being resolved.

A character with high Strength but little swordsmanship should not automatically receive the same sword-fighting effectiveness as a trained swordsman. Equally, a physically smaller but highly skilled fighter should retain the benefit of their training.

The letter-grade attribute classification recently discussed (F through EX) is a proposed way to display attribute values. It does not replace the underlying numerical attributes or the 0–20 action-rating framework. Its final boundaries remain to be confirmed.

### 2.3 Formula status

Earlier illustrative conversion tables and worked ratings were exploratory examples only. They exposed potential issues such as excessive ratings for highly specialised characters and under-crediting basic physical competence.

Do not implement those example tables as settled formulas.

The final calculation should be tested against characters with different combinations of physical capabilities and learned skills.

The goal is not to make every action depend on the same attributes or to create one universal combat statistic. Different actions should reward the capabilities that genuinely matter to them.

### 2.4 Critical results

**Agreed direction**

- A natural 20 can create a critical-success opportunity.
- A natural 1 can create a critical-failure opportunity.
- Extreme luck is valued as a source of memorable combat moments.
- A natural 20 does not automatically kill an opponent or bypass every defence.
- A natural 1 does not automatically cause catastrophic failure in every context.
- An impossible action does not become possible merely because a natural 20 is rolled.

**Open:** Exact critical triggers in opposed checks, whether a natural 20 always triggers a critical effect even if the total loses, critical severity, and how critical outcomes interact with armour, injury and techniques.

Critical results should be contextual. A critical success may create an unusually favourable result, such as a particularly effective opening or execution of a technique. Its exact consequence depends on the action and circumstances.

A critical failure may create an additional complication or expose the character to a consequence. It should not automatically turn every failed action into a catastrophic injury.

Critical results must respect:

- Physical possibility.
- The capabilities of the characters involved.
- Equipment and armour.
- Attack location and exposure.
- Existing injuries and conditions.
- The nature of the action being attempted.

### 2.5 Dice alternatives considered

2d10 was considered because its bell-shaped distribution makes average results more common and extreme results less common.

It is not the current default.

The current direction is d20 because the design values dramatic swings and extreme-luck possibilities. Revisit only if testing shows a compelling reason.

## 3. Combat resolution stages

**Proposed sequence:**

1. Action declaration.
2. Effectiveness calculation.
3. Dice resolution.
4. Impact location.
5. Raw damage calculation.
6. Armour interaction.
7. Health damage.
8. Injury assessment.
9. Ongoing condition and world-state updates.

### 3.1 Action declaration

The player or AI Game Master identifies the intended action.

The engine should interpret it into a mechanically meaningful action where possible.

Examples:

- A direct attack.
- A defensive manoeuvre.
- A counterattack.
- A movement action.
- A targeted or precision attack.
- A technique.
- A supernatural ability.

The chosen action determines which capabilities and circumstances are relevant.

### 3.2 Effectiveness calculation

The engine derives the relevant attack and defence ratings.

These values should reflect the actual capabilities involved rather than automatically using the same attributes for every attack or defence.

### 3.3 Dice resolution

The attacker and defender make their opposed d20 checks under the current combat direction.

The difference between their totals determines the result of the exchange, subject to the final rules for ties, critical outcomes and margin bands.

### 3.4 Impact location

If an attack connects, its impact location must be determined.

Possible approaches include random location selection, targeted attacks or a combination of precision and random resolution.

The exact location system remains open.

### 3.5 Damage and consequences

After the attack result and location are established, the engine calculates damage, armour interaction, health loss, injury and ongoing conditions.

The same damage event must not be applied twice. Health loss and injury assessment are related representations of one event.

## 4. Damage

### 4.1 Proposed starting model

`raw damage = weapon/spell base + technique contribution + relevant attribute contribution + supernatural contribution`

Not every action uses every term. The action profile determines relevant inputs.

Damage potential and attack effectiveness are separate.

A powerful attack can miss; a precise attack can connect but inflict modest damage.

A successful attack check does not automatically mean that the target suffers the full raw damage. Armour, resistance, impact location and other relevant factors still need to be resolved.

### 4.2 Physical and supernatural contributions

Physical attacks may draw on weapon characteristics, relevant attributes and learned techniques.

Supernatural attacks may involve additional contributions from Magic, Aura, Spirit or Holy, depending on the ability being used.

The four powers have separate cultivation systems and should not automatically produce identical damage effects or costs.

Supernatural contribution should not be added to every physical action merely because a character possesses a power.

For example, an ordinary sword attack does not automatically receive an Aura damage bonus. Aura must actually be applied through an appropriate ability, technique or action.

### 4.3 Damage types

**Proposed types:**

- Cutting
- Piercing
- Blunt
- Fire
- Cold
- Lightning
- Arcane
- Spiritual
- Holy
- Poison
- Environmental

Different armour and resistances should interact differently with different damage types.

Ordinary physical armour should not automatically protect against poison or spiritual attacks.

Exact damage types, subtypes and resistance formulas remain open.

### 4.4 Damage and injury are separate calculations

Damage to the health pool and the severity of a physical injury should not be treated as interchangeable.

The amount of HP lost does not directly determine the exact injury.

A low-damage precise attack may cause a serious injury to a vulnerable exposed location. A powerful attack absorbed by armour may cause substantial equipment damage but little bodily injury.

The engine should evaluate the actual circumstances of the impact when determining injury consequences.

## 5. Armour

**Agreed direction:** Armour should be more than one defence number. Coverage and the nature of the attack matter.

### 5.1 Proposed armour properties

- Protection
- Coverage
- Material
- Weight
- Durability
- Special properties

Body locations currently planned:

- Head
- Neck
- Torso
- Arms
- Hands
- Legs
- Feet

Sub-locations can be tracked when mechanically relevant.

### 5.2 Armour interaction

Armour should interact with penetration, deflection, absorption and damage type.

A simplified proposed relation is:

`effective armour resistance = base resistance - penetration`

`damage after armour = max(0, raw damage - effective armour resistance)`

This is only a placeholder model. Deflection, absorption, penetration, coverage and durability may need separate handling rather than one subtraction.

The armour calculation should account for whether an attack:

- Strikes a protected area.
- Strikes an exposed area.
- Is deflected by the armour.
- Is absorbed or partially absorbed.
- Penetrates the protective material.
- Bypasses the armour through an opening or vulnerable location.
- Damages the armour without causing substantial bodily injury.

### 5.3 Armour examples

- **Leather:** Lighter and flexible; limited protection against heavy impacts.
- **Chainmail:** Useful against many cuts; less reliable against blunt trauma and some piercing attacks.
- **Plate:** Strong protection against many physical attacks; heavier and dependent on coverage and construction.

These are broad design expectations, not final numerical values.

Different armour constructions and materials may have different characteristics. Do not treat every item in one armour category as mechanically identical.

## 6. Health and injuries

**Agreed**

- A general health pool and independently tracked injuries.
- Detailed body locations.
- Contextual death.

Health represents an abstract overall capacity to withstand harm. Injuries represent specific physical damage and functional consequences. Neither replaces the other.

### 6.1 Health

**Proposed model:**

`current health ∈ [0, maximum health]`

Maximum health may be influenced by physical attributes, ancestry, Body Reformation and other established factors.

Aura cultivation alone does not automatically increase physical health or attributes.

**Important clarification:** Health is not a universal 100-point pool. Dal's example starting health at character level 1 is approximately 22 HP.

Characters may have different maximum health based on their individual profiles and development.

### 6.2 Health bands

**Proposed health bands (not final):**

| Remaining health | State |
|---:|---|
| 76–100% | Healthy |
| 51–75% | Wounded |
| 26–50% | Injured |
| 1–25% | Critical |
| 0 | Incapacitated |

These are percentages of maximum health, not fixed HP values.

They are descriptive thresholds, not automatic injury rules. A character can have a serious injury at high health or low health without a specific wound.

Reaching zero health normally causes incapacitation, not automatic death. Fatal injuries remain a separate consideration.

### 6.3 Starting health and character level

**Agreed direction**

Starting health should have a small amount of random variation.

Dal's example starting HP at character level 1 is approximately 22.

**Proposed starting model:**

`Starting HP = Base Health + 1d6 + applicable modifier`

An illustrative Dal calculation could use a base of 18, a 1d6 roll and no additional modifier, producing 19–24 HP.

This is an example of the proposed approach, not a final universal formula.

### 6.4 HP growth profiles

**Proposed working baseline**

Characters may have different HP growth profiles based on their physical constitution and development.

| Profile | Suggested HP gained per level |
|---|---|
| Frail | 1d4 |
| Average | 1d6 |
| Robust | 1d8 |

These are proposed growth values, not confirmed final rules.

A Constitution modifier has been discussed as a possible influence, but Constitution is not currently one of the seven core physical attributes.

Whether Endurance, Durability or another derived measure should influence HP growth remains open.

Any modifier system should avoid creating an eighth core attribute without a clear design reason. A minimum HP gain should be maintained if modifiers are eventually introduced.

### 6.5 Level-up and health restoration

**Agreed direction**

A character level-up may increase maximum HP according to the character's established growth profile.

However, gaining a character level does not automatically:

- Restore all lost HP.
- Heal existing injuries.
- Remove bleeding, fractures or other conditions.
- Restore impaired physical functions.

Maximum health growth, current health restoration and injury recovery are separate processes.

The exact amount of HP gained at level-up remains provisional and belongs to the character progression rules as well as the combat system.

### 6.6 Body locations

**Agreed detailed locations:**

- Head
- Neck
- Torso
- Arms
- Hands
- Legs
- Feet

**Possible sub-locations:**

- Head: face, skull, jaw.
- Neck: throat, cervical area.
- Torso: chest, abdomen, back.
- Arms: upper arm, elbow, forearm.
- Hands: palm, fingers, wrist.
- Legs: thigh, knee, lower leg.
- Feet: ankle, foot, toes.

Only track sub-locations when they matter. Avoid simulating every joint during ordinary combat.

### 6.7 Injury severity

**Proposed categories:**

| Severity | Illustrative examples |
|---|---|
| Minor | Bruise, shallow cut |
| Moderate | Deep cut, sprain |
| Severe | Fracture, deep muscle wound |
| Critical | Major blood loss, serious organ trauma |
| Fatal | Trauma incompatible with survival without exceptional intervention |

Severity must reflect the actual physical injury, not merely health lost.

A low-damage precise attack may cause a serious injury to a vulnerable exposed location. A powerful attack absorbed by armour may cause substantial equipment damage but little bodily injury.

### 6.8 Injury consequences

**Agreed direction:** Injuries can affect effective capabilities through situational modifiers.

Examples:

- Fractured arm: reduced effective strength and weapon handling through that arm.
- Damaged leg: impaired speed, agility and movement.
- Head injury: impaired senses, reflexes or concentration.

Injuries should not automatically overwrite permanent base attributes. Recovery should restore previous capabilities unless lasting impairment remains.

**Proposed effective capability model:**

`effective capability = base capability + permanent modifiers + temporary modifiers`

Injury effects contribute temporary modifiers; incomplete recovery may eventually create a permanent modifier.

An injury's effects should be relevant to the affected body part and the activity being attempted. A damaged arm may interfere with sword use without necessarily affecting a character's ability to navigate or negotiate.

### 6.9 Injury record

**Proposed fields:**

- id
- type
- location
- sub-location
- severity
- cause
- damage type
- bleeding
- pain
- functional impairment
- infection risk
- treatment status
- recovery progress
- permanent effects

These records should allow the engine to track the injury independently of the abstract health pool.

## 7. Conditions

**Proposed ongoing conditions:**

- Bleeding
- Infection
- Fractures
- Burns
- Poisoning
- Concussion
- Exhaustion

Conditions should be tracked when they have meaningful ongoing effects.

Minor scratches should not create needless simulation overhead.

Conditions may arise from injuries, attacks, environmental hazards, poison or other events. Their duration, severity and consequences should depend on their nature and the circumstances.

The engine should determine condition effects and progression. The AI Game Master narrates their observable consequences.

## 8. Incapacitation and death

**Agreed:** Death is contextual.

**Proposed distinctions:**

- **Incapacitated:** Unable to continue combat due to unconsciousness, pain, exhaustion or physical limitation. Not necessarily close to death.
- **Dying:** Life-threatening injury or condition that may deteriorate without intervention.
- **Dead:** Death has occurred. Ordinary healing cannot reverse it.

Reaching zero health should normally cause incapacitation, not automatic death.

An injury can nevertheless be immediately fatal if it causes unsurvivable trauma to a vital structure.

The engine determines whether a character is incapacitated, dying or dead. The AI narrates the outcome and must not arbitrarily choose survival or death.

Exceptional resurrection or divine intervention, if available in the world, must have explicit rules of their own.

A critical hit does not automatically kill. Its actual consequences depend on the attack, location, armour, injury and established rules.

Likewise, a critical failure should not automatically cause death or catastrophic injury.

## 9. Healing and recovery

**Proposed recovery stages:**

1. **Acute:** Immediate treatment and stabilisation.
2. **Recovery:** Injury is healing but still limits the character.
3. **Rehabilitation:** Physical function is being restored.
4. **Recovered:** Normal function returns, or remaining impairment is recorded as permanent.

**Proposed treatment methods:**

- Rest
- Bandages
- Splints
- Medicine
- Skilled medical treatment
- Alchemy
- Magic
- Holy Power

Healing should not automatically mean complete restoration.

A magically closed wound may still require time to regain strength and function. Different injuries require different treatment.

Treatment effectiveness depends on the injury, severity, available knowledge, quality of treatment and circumstances.

Magic and Holy may provide healing capabilities, but they should not automatically make physical injury meaningless. Their exact healing rules and limitations remain open.

The healing system must distinguish between:

- Restoring lost HP.
- Stabilising a dangerous condition.
- Closing or repairing an injury.
- Restoring normal physical function.
- Removing a lasting impairment.

These outcomes are related but not identical.

## 10. Armour durability

**Proposed:** Armour has durability separate from character health.

Attacks may deflect, be absorbed, partially penetrate or bypass coverage. Repeated impacts can damage components, straps, fastenings and protective integrity.

Avoid a simplistic durability counter that decreases identically with every hit. Force, penetration, location, material and attack type should matter.

Armour damage should be tracked where it creates meaningful consequences. A minor impact should not necessarily require detailed degradation calculations.

The exact durability model and repair rules remain open.

## 11. Open numerical work

The following must be tested before implementation is considered stable:

- 0–20 action-rating formula, conversion tables and weights.
- Exact opposed-check tie handling and margin outcome bands.
- Critical success and failure triggers, severity and interactions.
- Weapon and technique damage values.
- Attribute contributions to damage.
- Armour protection, penetration and durability.
- Location selection and precision attacks.
- Health maximum and health thresholds.
- Starting HP formula and random variation.
- HP growth profiles and level-up calculations.
- Whether Endurance, Durability or derived characteristics influence maximum HP.
- Injury severity thresholds and capability penalties.
- Bleeding and other condition progression.
- Healing speed and treatment effectiveness.
- Incapacitation, dying and fatal-injury criteria.

All numerical proposals should be treated as working baselines rather than final balance decisions.

The character attribute scale, skill scale, Character XP and character-level progression should remain consistent with their own system documents. Combat should use the relevant derived capabilities without duplicating or redefining those systems.

## 12. First balance test

Use three contrasting test characters:

1. **Dal:** Capable swordsman, moderately trained physically, latent Aura potential.
2. **Heavily armoured knight:** Physically strong, experienced and protected by quality armour.
3. **Highly trained assassin:** Exceptionally skilled and agile, no supernatural powers.

Run comparable encounters and record:

- Attack outcomes.
- Defence outcomes.
- Action-rating differences.
- The effect of d20 variation.
- Damage.
- Armour interaction.
- Impact locations.
- Injury severity.
- Ongoing conditions.
- Recovery requirements.

The tests should include both favourable and unfavourable circumstances for each character.

For example, the assassin should have opportunities to exploit positioning and precision, while the knight should benefit from armour and experience. Dal should demonstrate the value of balanced physical development and swordsmanship without relying on supernatural powers.

The aim is not to force a predetermined winner. It is to expose weaknesses in the formulas and determine whether different character builds have meaningful strengths and vulnerabilities.

Test extreme dice outcomes as well as average outcomes. The system should allow dramatic reversals while remaining consistent with the capabilities and circumstances of the characters.

Use the results to expose formula problems before expanding the weapon and technique catalogue.

## 13. Dice and combat design decision record

**Agreed current direction:** d20 is the universal resolution die. Combat uses opposed d20 checks with action ratings derived from relevant capabilities.

The user values extreme luck as a source of exciting combat moments. For that reason, 2d10 is not the current preferred combat die: its narrower distribution reduces the frequency of extreme outcomes. It remains a possible test alternative, not the current rule.

**Agreed direction:** Natural 1 and natural 20 create opportunities for critical failure and critical success, respectively. Their exact effects are open. Critical results must respect physical possibility, equipment, armour, location and established world rules.

**Agreed direction:** Health and injuries are tracked separately. Body locations are detailed, and death is contextual rather than determined by a single HP threshold.

**Agreed direction:** A character's maximum health is not a universal 100-point value. Dal's example starting HP is approximately 22 at character level 1, with some random variation preferred.

**Proposed:** Different character growth profiles may determine HP gained at level-up, with Frail, Average and Robust profiles using d4, d6 and d8 respectively. These values require testing.

**Important distinction:** A successful attack check determines whether and how an attack connects. It does not by itself determine damage, armour penetration, injury severity or death.

The combat system should remain deterministic in its mechanical resolution while preserving uncertainty and dramatic variation through the d20.

## 14. v0.4 working baseline (tested)

**Status:** Working baseline, implemented in `engine/combat.js` and tested in `sims/`. Numbers remain tunable.

### 14.1 Action rating

**Agreed (working baseline):** Keep the linear conversion.

`R = primary attribute + floor(secondary attribute / 2) + skill + technique + situational modifier`, capped 0–20.

| Input | Conversion | Range |
|---|---|---|
| Attribute | 1–10 → 0, then +1 per 10 points | 0–8 |
| Skill | 1–10 → 0, 11–25 → 1, 26–40 → 2, 41–55 → 3, 56–70 → 4, 71–85 → 5, 86–100 → 6 | 0–6 |
| Technique | Learned 0, Practised 1, Refined/Mastered 2 (capped) | 0–2 |

A square-root conversion with more resolution in the human range (5–25) was tested. Duel outcomes were practically identical, because opposed checks depend on the difference between ratings, not their absolute values. The linear version keeps more headroom for superhuman beings.

### 14.2 Armour model for v1

**Agreed:** Armour uses four parts. Durability is deferred to a later version.

1. **Resistance by damage type** (cut / pierce / blunt).
2. **Coverage:** chance a hit lands on a protected location.
3. **Encumbrance:** heavy armour lowers defence ratings.
4. **Targeted attacks:** the attacker accepts a penalty to aim at a gap; if the attack lands, armour is bypassed.

| Armour | Cut | Pierce | Blunt | Coverage | Defence penalty | Fatigue from round |
|---|---:|---:|---:|---:|---:|---:|
| None | 0 | 0 | 0 | 0% | 0 | — |
| Leather | 2 | 1 | 1 | 60% | 0 | — |
| Chain | 4 | 2 | 1 | 70% | 1 | 8 |
| Plate | 6 | 3 | 2 | 85% | 2 | 6 |

Fatigue start is delayed by the wearer's Endurance contribution.

**Agreed:** The targeted-attack penalty depends on skill: `penalty = max(1, 6 − skill contribution)`. A skilled assassin pays 2, Dal pays 3, an untrained bandit pays 5.

Each attack has its own damage type and die. A longsword cut is d8 cutting; a thrust is d6 piercing.

### 14.3 Balance target

**Agreed:** A level-1 hero should beat a veteran knight in plate roughly 5–15% of the time in a straight duel. Better odds should come from equipment, preparation, terrain or tactics.

### 14.4 Simulation results (v0.4, 10,000 duels each)

| Duel | Result |
|---|---|
| Dal vs bandit | Dal wins ~99% |
| Dal vs knight (cut) | Dal wins ~4% |
| Dal vs knight (aims at gaps) | Dal wins ~13% |
| Dal vs assassin | Dal wins ~36% |
| Assassin vs knight (dagger) | Assassin wins ~6% |
| Assassin vs knight (aims at gaps) | Assassin wins ~43% |

Fights last a median of 5–13 rounds. The engine should resolve exchanges locally and the AI should narrate per round or per key moment, not per exchange, to limit API calls.

### 14.5 Feature flags

Features that the UI and choices cannot yet show stay implemented but switched off in `engine/combat.js` (`FEATURES`), instead of being removed. Currently off: `fatigue`, `targetedAttacks`.

## 15. v0.5 working baseline — HP, locations and injuries (tested)

**Status:** Working baseline, implemented in `engine/health.js`. Numbers remain tunable. This simplifies the detailed location list in §6.6 to four locations for v1; sub-locations stay deferred.

### 15.1 Locations

**Agreed:** Four locations for v1: head, torso, arms, legs.

| Location | d20 | Chance |
|---|---|---:|
| Head | 1–2 | 10% |
| Torso | 3–12 | 50% |
| Arms | 13–16 | 20% |
| Legs | 17–20 | 20% |

Armour coverage is per location (chance the hit lands on protection):

| Armour | Head | Torso | Arms | Legs |
|---|---:|---:|---:|---:|
| Leather | 0% | 90% | 50% | 50% |
| Chain | 30% | 90% | 70% | 50% |
| Plate | 80% | 95% | 80% | 80% |

### 15.2 Injury severity

Damage after armour is compared with an injury threshold: `T = 3 + Durability contribution` (Dal: 4).

| Damage after armour | Severity |
|---|---|
| below T | Minor — HP only, no tracked injury |
| T | Moderate |
| 2T | Severe |
| 3T | Critical |
| 5T (head/torso only) | Fatal |

Head hits count 1.5× for severity only, not for HP. Limbs can be critical but never fatal.

### 15.3 Injury effects

Penalties to attack / defence ratings, summed across injuries and capped at 8 each:

| Location | Moderate | Severe | Critical |
|---|---|---|---|
| Head | −1 / −1 | −2 / −2 | −4 / −4 |
| Torso | 0 / −1 | −1 / −2 | −3 / −3 |
| Arms | −1 / 0 | −3 / −1 | −5 / −2 |
| Legs | 0 / −1 | −1 / −3 | −2 / −5 |

Bleeding per round: severe torso 1, critical torso 2, critical head/arms/legs 1.

### 15.4 Zero HP and death

- At 0 HP the character is **incapacitated**.
- They are **dying** instead if untreated bleeding totals 2 or more, or they have an untreated critical head/torso injury.
- A dying character dies after 3 rounds unless stabilised. Basic first aid stops bleeding and turns dying into incapacitated.
- Only a fatal head/torso hit kills outright.

### 15.5 Simulation results (v0.5, 10,000 duels each)

| Duel | Win rate | When the loser falls |
|---|---|---|
| Dal vs bandit | Dal ~96% | out 69%, dying 29%, dead 3% |
| Dal vs knight | Dal ~3% | out 56%, dying 42%, dead 2% |
| Dal vs knight (gaps) | Dal ~9% | out 58%, dying 40%, dead 2% |
| Dal vs assassin | Dal ~40% | out 85%, dying 14%, dead 1% |
| Assassin vs knight (gaps) | Assassin ~30% | out 80%, dying 19%, dead 2% |

Losing a fight usually means being incapacitated, not killed. Outright death is rare (1–3%). Injuries snowball: the first fighter to be seriously hurt usually loses, which lowered the targeted-attack win rates compared with v0.4.

**Open:** recovery times, treatment skill checks, permanent impairment, and how injuries carry over between fights.


## 16. Game modes (v0.6)

**Agreed:** The game has two modes inside the same game and the same engine. The mode is chosen when a campaign is created and is locked for that campaign. Modes only switch engine feature flags (`engine/modes.js`); action ratings, armour and hit odds are identical in both.

| | Story (default) | Realistic |
|---|---|---|
| Hit odds and armour | Same | Same |
| Injuries | Recorded and narrated, no penalties | Penalties to attack/defence |
| Bleeding | Off | On |
| 0 HP | Always incapacitated (knocked out, captured) | Incapacitated, or dying with heavy bleeding / critical head-torso wound |
| Fatal hits | Off | On |
| Aim for armour gaps | Off | On |

**Principle:** More rules must not make the AI's job harder. The engine applies the rules; the AI receives only the result (for example: "hit to the left arm, severe injury, −3 to attack") and narrates it. The prompt never contains the rulebook.

### 16.1 Simulation results (v0.6, 10,000 duels each)

| Duel | Story | Realistic |
|---|---|---|
| Dal vs bandit | Dal ~99% | Dal ~96% |
| Dal vs knight | Dal ~4% | Dal ~3% (~9% aiming for gaps) |
| Dal vs assassin | Dal ~35% | Dal ~40% |

In Story mode every loser ends incapacitated; nobody dies.

**Agreed:** Story mode gives no heroic bonus. It is gentler in consequences only; the odds stay the same in both modes.

### 16.2 No unexplained deaths

**Agreed:** The purpose of the modes is that a new player is never overwhelmed at the start and never dies without understanding why.

- Story is the default mode and nobody dies in it.
- In Realistic, every lethal state is announced as it happens: the engine reports each injury, each round of bleeding with remaining HP, and while dying, the rounds left (`roundsLeft`). The AI must narrate these and the UI must show them.
- Only a fatal hit kills without a countdown, and it is rare (1–3% of lost fights in simulation).


## 17. Engine in the turn loop (v0.7)

**Status:** Implemented in the app (`engine/bridge.js`, `engine/bestiary.js`, `ai.js`, `ui.js`). Tested with the AI mocked.

### 17.1 What the AI no longer decides

- **Enemy stats and HP.** To start a fight the AI sets `combatActive`, `enemyName` and `enemyType`, the closest template: bandit, soldier, knight, assassin, wolf, bear, brute. The engine builds the enemy. Unknown types become a bandit.
- **Damage during fights.** `hpDelta` is ignored while fighting and on the turn a fight starts.
- **Attack outcomes.** Choices carry `combatAction` (`none`, `attack`, `attack_gap`). An attack is resolved by the engine, and the dice animation shows the engine's real roll against the defender's total.

### 17.2 One combat turn

1. If the hero attacks, the engine resolves the attack.
2. Whatever the hero did, the enemy attacks back if it can still fight.
3. Bleeding and dying advance one round.
4. The AI receives an `ENGINE COMBAT RESULT` block and must narrate it exactly.
5. The fight ends when one side is out, or when the AI says the enemy fled or surrendered, or the hero escaped.

A fight always offers at least one attack choice; the app adds one if the AI forgets. Attack choices show the real hit chance (for example "⚔️ Attack · 43% to hit").

### 17.3 Losing a fight

- **Story:** the existing death-save flow. Success means getting up; failure means waking at a safe place, poorer. Nobody dies.
- **Realistic, incapacitated:** same as Story.
- **Realistic, dying:** each death-save roll is one dying round. Success stabilises; running out of rounds kills the hero. A fatal hit kills at once. A dead hero cannot act; Rewind undoes the last turn.

### 17.4 Hero profiles

Heroes created before the engine have no attributes. They get a default "trained adventurer" profile: all attributes 20, swordsmanship 40, longsword. Armour comes from AC: 12+ leather, 14+ chain, 16+ plate.

### 17.5 Provisional rules (to revisit)

- Injuries heal one severity step per in-game day.
- Bleeding stops when a fight ends (field dressing).
- Character creation does not yet generate attributes; level-ups do not change the combat profile.

### 17.6 Bugs fixed while integrating

- `ai.js` had never parsed in any commit: raw line breaks inside strings and three corrupted regular expressions, from the file having been "unescaped" once. No turn could run.
- `CHOICE_ITEM_SCHEMA` was defined in `ui.js` but used by `ai.js`, which loads first. Moved to `ai.js`.
- The service-worker cache was bumped to v15 so browsers pick up the new files.


## 18. Threat assessment (v0.8)

**Status:** Implemented in `engine/threat.js`. Tested.

**Agreed:** Enemies do not scale with the hero's level. Each enemy type has fixed stats; the engine measures how dangerous it is for the hero as they are now.

At the start of a fight, and for every enemy type each turn, the engine simulates the duel 200 times from the current state (a few milliseconds) and classifies it:

| Tier | Hero wins |
|---|---|
| Trivial | 95%+ and loses at most 15% HP on average |
| Fair | 40–95% |
| Dangerous | 10–40% |
| Deadly | below 10% |

- The AI receives an ENCOUNTER GUIDE with the tier of every enemy type. Real fights should be fair or dangerous; trivial foes are handled in narration; deadly foes must be telegraphed so the player can avoid them.
- The combat HUD shows the tier next to the enemy name.
- Within one fight the tier is fixed at the start, so growth rewards the fight the hero actually chose.

**Next (agreed order):** group combat (minions as one "mob" plus a leader). Enemy ranks and trivial-fight resolution are in §19.


## 19. Enemy ranks and trivial fights (v0.9)

**Status:** Implemented in `engine/bestiary.js`, `engine/bridge.js` and the app. Tested.

### 19.1 Ranks within each enemy type

**Agreed:** Each enemy type has three fixed ranks. They never scale to the hero: a stronger hero meets stronger foes by meeting veterans and elites.

| Rank | Attributes | Weapon skill | Technique | HP | Armour (humanoids) |
|---|---:|---:|---:|---:|---|
| Common | +0 | +0 | +0 | ×1.0 | as template |
| Veteran | +8 | +15 | +1 step | ×1.25 | +1 step |
| Elite | +16 | +30 | +2 steps | ×1.5 | +1 step |

Beasts (wolf, bear) keep their hide. Elite names: Bandit chief, Sergeant, Knight champion, Master assassin, Alpha wolf, Great bear, Warlord brute.

The AI sets `enemyRank` with `enemyType`. The encounter guide gives the tier of every type at every rank, for example `bandit: common=trivial, veteran=fair, elite "Bandit chief"=fair`.

### 19.2 Trivial fights

**Agreed:** A setting decides what happens when a fight starts against a trivial foe:

| Setting | What happens |
|---|---|
| Resolve automatically (default) | The engine plays the whole fight with the real rules at once and adds one line to the story, e.g. "Kaelen deals with Ragged thug in 2 exchanges without a scratch." |
| Ask me | A "⚡ Quick finish" choice appears beside the normal fight choices. |
| Always fight | The fight is played round by round. |

A quick fight uses the same rules, so damage and injuries still apply, and it can rarely go wrong. Trivial fights teach nothing (§18, character-development §14).
