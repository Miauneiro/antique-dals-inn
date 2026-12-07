# Combat System

**Status:** Mixed — foundational architecture agreed; numerical rules provisional/open  
**Version:** 0.1

## 1. Design goals

Combat should:
- Resolve actions consistently through deterministic rules.
- Use character attributes, skills, techniques, equipment and circumstances.
- Allow skill and tactics to matter alongside raw power.
- Distinguish attack success, damage and secondary effects.
- Produce meaningful injuries and consequences.
- Avoid making armour, healing or high-level powers automatically decisive.

The AI Game Master narrates outcomes. The game engine calculates and validates mechanics.

## 2. Combat resolution

**Agreed direction**

- Use a d20-based resolution system.
- Calculate action capability values on a 0–20 scale.
- Use attributes, skills, techniques, equipment and circumstances where relevant.
- Different actions may use different attribute and skill combinations.
- Keep hit resolution, damage and additional effects separate.

**Proposed refinement, not yet confirmed:** Calculate attacker and defender ratings separately, then resolve with a d20 and a defence target. This avoids subtracting defence into a score and then accidentally double-counting it when adding a die.

One possible form:

`margin = d20_roll + attack_rating - (baseline + defence_rating)`

The ratings are each calculated from relevant inputs and clamped to 0–20. Exact weights, baseline, outcome bands and natural 1/20 treatment remain open.

Do not finalise the formula until representative scenarios have been tested.

## 3. Combat resolution stages

Proposed sequence:

1. Action declaration.
2. Effectiveness calculation.
3. Dice resolution.
4. Impact location.
5. Raw damage calculation.
6. Armour interaction.
7. Health damage.
8. Injury assessment.
9. Ongoing condition and world-state updates.

The same damage event must not be applied twice. Health loss and injury assessment are related representations of one event.

## 4. Damage

**Proposed starting model**

`raw damage = weapon/spell base + technique contribution + relevant attribute contribution + supernatural contribution`

Not every action uses every term. The action profile determines relevant inputs.

Damage potential and attack effectiveness are separate. A powerful attack can miss; a precise attack can connect but inflict modest damage.

### Damage types

Proposed types:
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

Different armour and resistances should interact differently with different damage types. Ordinary physical armour should not automatically protect against poison or spiritual attacks.

Exact damage types and resistance formula remain open.

## 5. Armour

**Agreed direction:** Armour should be more than one defence number. Coverage and the nature of the attack matter.

**Proposed armour properties**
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

Armour should interact with penetration, deflection, absorption and damage type. A simplified proposed relation is:

`effective armour resistance = base resistance - penetration`

`damage after armour = max(0, raw damage - effective armour resistance)`

This is only a placeholder model. Deflection, absorption, penetration, coverage and durability may need separate handling rather than one subtraction.

Armour examples:
- Leather: lighter and flexible; limited protection against heavy impacts.
- Chainmail: useful against many cuts; less reliable against blunt trauma and some piercing attacks.
- Plate: strong protection against many physical attacks; heavier and dependent on coverage and construction.

These are broad design expectations, not final numerical values.

## 6. Health and injuries

**Agreed**
- A general health pool and independently tracked injuries.
- Detailed body locations.
- Contextual death.

Health represents an abstract overall capacity to withstand harm. Injuries represent specific physical damage and functional consequences. Neither replaces the other.

### Health

Proposed model:

`current health ∈ [0, maximum health]`

Maximum health may be influenced by physical attributes, ancestry, Body Reformation and other established factors. Aura cultivation alone does not automatically increase physical health or attributes.

**Proposed health bands (not final):**

| Remaining health | State |
|---:|---|
| 76–100% | Healthy |
| 51–75% | Wounded |
| 26–50% | Injured |
| 1–25% | Critical |
| 0 | Incapacitated |

These are descriptive thresholds, not automatic injury rules. A character can have a serious injury at high health or low health without a specific wound.

### Body locations

Agreed detailed locations:
- Head
- Neck
- Torso
- Arms
- Hands
- Legs
- Feet

Possible sub-locations:
- Head: face, skull, jaw.
- Neck: throat, cervical area.
- Torso: chest, abdomen, back.
- Arms: upper arm, elbow, forearm.
- Hands: palm, fingers, wrist.
- Legs: thigh, knee, lower leg.
- Feet: ankle, foot, toes.

Only track sub-locations when they matter. Avoid simulating every joint during ordinary combat.

### Injury severity

Proposed categories:

| Severity | Illustrative examples |
|---|---|
| Minor | Bruise, shallow cut |
| Moderate | Deep cut, sprain |
| Severe | Fracture, deep muscle wound |
| Critical | Major blood loss, serious organ trauma |
| Fatal | Trauma incompatible with survival without exceptional intervention |

Severity must reflect the actual physical injury, not merely health lost.

A low-damage precise attack may cause a serious injury to a vulnerable exposed location. A powerful attack absorbed by armour may cause substantial equipment damage but little bodily injury.

### Injury consequences

**Agreed direction:** Injuries can affect effective capabilities through situational modifiers.

Examples:
- Fractured arm: reduced effective strength and weapon handling through that arm.
- Damaged leg: impaired speed, agility and movement.
- Head injury: impaired senses, reflexes or concentration.

Injuries should not automatically overwrite permanent base attributes. Recovery should restore previous capabilities unless lasting impairment remains.

Proposed effective capability model:

`effective capability = base capability + permanent modifiers + temporary modifiers`

Injury effects contribute temporary modifiers; incomplete recovery may eventually create a permanent modifier.

### Injury record

Proposed fields:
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

## 7. Conditions

Proposed ongoing conditions:
- Bleeding
- Infection
- Fractures
- Burns
- Poisoning
- Concussion
- Exhaustion

Conditions should be tracked when they have meaningful ongoing effects. Minor scratches should not create needless simulation overhead.

## 8. Incapacitation and death

**Agreed:** Death is contextual.

Proposed distinctions:

- **Incapacitated:** unable to continue combat due to unconsciousness, pain, exhaustion or physical limitation. Not necessarily close to death.
- **Dying:** life-threatening injury or condition that may deteriorate without intervention.
- **Dead:** death has occurred. Ordinary healing cannot reverse it.

Reaching zero health should normally cause incapacitation, not automatic death. An injury can nevertheless be immediately fatal if it causes unsurvivable trauma to a vital structure.

The engine determines whether a character is incapacitated, dying or dead. The AI narrates the outcome and must not arbitrarily choose survival or death.

Exceptional resurrection or divine intervention, if available in the world, must have explicit rules of its own.

## 9. Healing and recovery

Proposed recovery stages:
1. Acute: immediate treatment and stabilisation.
2. Recovery: injury is healing but still limits the character.
3. Rehabilitation: physical function is being restored.
4. Recovered: normal function returns, or remaining impairment is recorded as permanent.

Proposed treatment methods:
- Rest
- Bandages
- Splints
- Medicine
- Skilled medical treatment
- Alchemy
- Magic
- Holy Power

Healing should not automatically mean complete restoration. A magically closed wound may still require time to regain strength and function. Different injuries require different treatment.

## 10. Armour durability

**Proposed:** Armour has durability separate from character health. Attacks may deflect, be absorbed, partially penetrate or bypass coverage. Repeated impacts can damage components, straps, fastenings and protective integrity.

Avoid a simplistic durability counter that decreases identically with every hit. Force, penetration, location, material and attack type should matter.

## 11. Open numerical work

The following must be tested before implementation is considered stable:
- 0–20 action-rating formula and weights.
- d20 target/baseline and outcome bands.
- Critical success and failure rules.
- Weapon and technique damage values.
- Attribute contributions to damage.
- Armour protection, penetration and durability.
- Location selection and precision attacks.
- Health maximum and health thresholds.
- Injury severity thresholds and capability penalties.
- Bleeding and other condition progression.
- Healing speed and treatment effectiveness.
- Incapacitation, dying and fatal-injury criteria.

## 12. First balance test

Use three contrasting test characters:
1. Dal: capable swordsman, moderately trained physically, latent Aura potential.
2. Heavily armoured knight: physically strong, experienced and protected by quality armour.
3. Highly trained assassin: exceptionally skilled and agile, no supernatural powers.

Run comparable encounters and record attack outcomes, damage, armour interaction, injuries and recovery. Use the results to expose formula problems before expanding the weapon and technique catalogue.
