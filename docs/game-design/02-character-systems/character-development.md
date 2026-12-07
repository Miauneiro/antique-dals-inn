# Character Development

**Status:** Mixed — confirmed foundations and provisional numerical details  
**Version:** 0.1

## 1. Character attributes

**Agreed direction:** Attributes represent underlying capabilities. Skills represent learned disciplines. A character can be physically strong but inexperienced with a sword.

Seven core physical attributes are currently proposed:

| Attribute | Meaning |
|---|---|
| Strength | Raw physical force, lifting, grappling and impact |
| Agility | Balance, coordination, flexibility and movement precision |
| Speed | Movement speed, acceleration and execution speed |
| Endurance | Sustained effort and resistance to fatigue |
| Durability | Ability to withstand physical trauma and physical stress |
| Reflexes | Reaction time and response to threats |
| Senses | Sight, hearing, smell and environmental awareness |

**Open:** Whether these seven are the final complete core set.

### Attribute scale

**Agreed direction:** Show both a numerical value and a descriptive rank.

**Proposed:** Scale of 1–100.

| Range | Proposed rank |
|---:|---|
| 1–10 | Frail |
| 11–20 | Poor |
| 21–35 | Below Average |
| 36–50 | Average |
| 51–65 | Trained |
| 66–75 | Advanced |
| 76–85 | Exceptional |
| 86–95 | Masterful |
| 96–100 | Legendary |

The scale boundaries and labels remain subject to balance testing.

## 2. Natural limits

**Agreed direction:** Each character has individual natural limits for each attribute. Aptitude, ancestry/species, early development and exceptional circumstances may influence those limits, but must not dictate destiny.

**Proposed model:** Store base attributes, natural limits, training development, reformation modifiers and temporary modifiers separately. Calculate effective values rather than overwriting the underlying record.

Illustrative decomposition:

`effective attribute = base + training + permanent reformation + temporary modifiers`

The exact handling of caps and interactions remains open.

Ordinary training should approach natural limits with diminishing returns rather than increase attributes indefinitely. Whether and how natural limits can be changed through rare interventions requires further specification.

## 3. Physical training

**Agreed foundations**

- Physical attributes improve through physical training and relevant experiences.
- Aura cultivation does not automatically increase muscular strength, bone strength or physical attributes.
- Aura can be used to reinforce the body temporarily or while actively applied.
- A character without supernatural powers can become exceptionally capable through ordinary training, discipline and skill.
- Physical conditioning and Aura cultivation complement one another but are separate systems.

**Proposed training factors**
- Training quality
- Intensity
- Consistency
- Recovery
- Instruction
- Current development and proximity to natural limits

**Proposed intensity levels:** Light, Moderate, Intensive. Intensive training is not automatically better; exhaustion, injury and insufficient recovery can reduce its value.

**Proposed recovery states:** Fresh, Fatigued, Overexerted.

Anti-exploit principle: repeating trivial actions should not create unlimited gains. The engine should assess relevance, duration, intensity, quality, fatigue and recovery.

**Open:** Exact training-gain formula, time units, fatigue model and the extent to which combat contributes to attribute growth.

## 4. Body Reformation

**Agreed foundation:** Body Reformation is distinct from ordinary physical training and supernatural power cultivation. It can fundamentally change what a body is capable of doing.

Rare, expensive elixirs are a primary known route. Other possible routes — natural phenomena, exceptional trials or rituals, inherited or dormant traits — are **proposals**, not fully established rules.

Distinction:
- **Body Reformation:** changes the body's underlying capabilities or potential.
- **Body Specialisation:** develops existing capacity through training.

**Proposed reformation categories:** muscular, skeletal, nervous, respiratory, sensory, regenerative and energetic.

Reformation should be specific rather than a generic stat increase. Compatibility, side effects, failure risks and lasting consequences need individual rules. Reformation does not automatically awaken Magic, Aura, Spirit or Holy.

**Proposed record fields:** identity, origin/method, compatibility, affected attributes and functions, permanent/temporary effects, side effects, success/failure conditions and history.

## 5. Skills

**Agreed direction:** Skills are learned disciplines, distinct from attributes.

**Proposed numerical scale:** 1–100, with descriptive ranks:

| Range | Proposed rank |
|---:|---|
| 1–10 | Novice |
| 11–20 | Beginner |
| 21–35 | Apprentice |
| 36–50 | Competent |
| 51–65 | Skilled |
| 66–75 | Advanced |
| 76–85 | Expert |
| 86–95 | Master |
| 96–100 | Grandmaster |

Skill scale and boundaries require testing.

**Proposed skill categories and examples**

- Martial: Swordsmanship, Spearmanship, Axe Combat, Daggers, Unarmed Combat, Archery, Shield Combat.
- Physical: Athletics, Acrobatics, Climbing, Swimming, Evasion.
- Stealth: Sneaking, Concealment, Silent Movement, Ambush, Lockpicking.
- Survival: Tracking, Hunting, Foraging, Wilderness Navigation, Campcraft.
- Knowledge/practical: Alchemy, Medicine, Herbalism, Investigation, Appraisal.

The catalogue is not final.

## 6. Techniques

**Agreed direction:** Techniques are specific learned actions. A character can know a technique without executing it effectively under pressure.

Acquisition routes include instruction, manuals, observation, experimentation, combat, discovery and personal invention.

**Proposed proficiency stages:**
1. Learned
2. Practised
3. Refined
4. Mastered

**Proposed technique categories:** Offensive, Defensive, Movement, Counter, Utility. Supernatural source should be a tag rather than forcing every supernatural technique into a separate functional category. For example, an Aura Parry could be Defensive, Counter and Supernatural.

Techniques may have prerequisites including skill level, attributes, other techniques, instructor rank, discovery, power Realm or special knowledge.

**Proposed technique data:** name, primary function, tags, requirements, execution, resource cost, difficulty, range, risk, proficiency, limitations and vulnerabilities.

## 7. Instructors

**Agreed direction**

- Instructor rank is discipline-specific.
- Practitioner power and teaching ability are separate.
- A powerful practitioner is not automatically a good teacher.
- A gifted teacher need not be the strongest practitioner.
- Instruction accelerates and guides development but should not be mandatory for all progression.
- Independent training, manuals, combat experience, discovery and relics/records are alternative learning routes.
- Some advanced techniques or specialised knowledge may genuinely require a teacher or source.

**Proposed teaching ranks:**
1. Basic Instructor
2. Skilled Instructor
3. Expert Instructor
4. Master
5. Grandmaster
6. Legendary Master

**Open:** Exact mapping between student progression, instructor qualification and what each rank may teach.

## 8. Character example: Dal

**Agreed character foundation**

- 25 years old; slightly taller and more muscular than average.
- Light brown hair; generally unremarkable at first glance, but handsome on closer inspection.
- Family back home consists of his mother, sister, niece and nephew.
- Swordsman, taught by his father, who was a slightly better than average knight. Father's current status is unknown.
- Already feels some Aura but does not yet understand it.
- His mother was very sensitive to spirits.
- He has different forms of connection to all four powers, but these do not grant automatic proficiency.
- He is exceptionally kind; Holy potential is connected to that nature and he healed insects as a child.
- Magic is the only power he intentionally pursues at the start, driven by curiosity about the world's mysteries.
- His swordsmanship is foundational to his identity, but the four powers are not required to be channelled through his sword.
- The idea of discovering a deeper Original Power is a possible long-term investigation, not a guaranteed destiny or prophecy.

**Important:** Do not invent the father's fate, or turn Dal's potential into automatic mastery or guaranteed plot outcomes.
