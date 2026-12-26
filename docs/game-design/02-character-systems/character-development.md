# Character Development

**Status:** Mixed — confirmed foundations and provisional numerical details  
**Version:** 0.8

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

The earlier descriptive bands below are **deprecated** because they incorrectly treated 36–50 as ordinary human average. The current world scale places ordinary human starting attributes much lower.

**Current agreed reference point:** Ordinary humans commonly begin around 5–10 in basic physical attributes. A well-trained human may be around 15–25, depending on the attribute and their training. Dal is around 20 in most physical attributes. Beings with attributes 80 or more points above Dal can exist.

**Proposed broad benchmark bands (not final):**

Grade	Numerical value	General interpretation
F	    1–5	            Underdeveloped or impaired
E	    6–10	        Ordinary human
D	    11–20	        Conditioned / well-trained human
C	    21–30	        Highly trained / exceptional human
B	    31–40	        Peak human / extraordinary
A	    41–50	        Beyond ordinary human capability
S	    51–60	        Superhuman
SS	    61–75	        Powerful superhuman
SSS	    76–95	        Legendary capability
EX	    96–100	        Near-mythical capability

These are reference bands, not hard biological limits or universal species classifications. Different species and beings may have very different natural ranges. The numerical scale, descriptive labels and boundaries require balance testing.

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

**Proposed teaching ceilings for numerical skills:**

| Instructor rank | Suggested maximum skill level they can effectively teach |
|---|---:|
| Basic Instructor | 20 |
| Skilled Instructor | 35 |
| Expert Instructor | 50 |
| Master | 65 |
| Grandmaster | 85 |
| Legendary Master | 100 |

These ceilings are a working proposal, not confirmed rules. They should not be confused with the instructor's own skill or practitioner level.

**Open:** Exact mapping between student progression, instructor qualification and what each rank may teach.

For supernatural disciplines, an instructor's own understanding of a power's stages also matters. A practitioner who has reached a particular Realm may be able to teach its fundamentals, but should not automatically be qualified to teach advanced knowledge beyond their own understanding. Exceptional theoretical knowledge or unusual teaching methods may create exceptions.

## 8. Character XP and progression

### 8.1 Purpose of Character XP

**Agreed direction**

Character XP represents the overall experience a character gains through meaningful gameplay.

It is separate from individual attributes, skills, techniques, talents and supernatural cultivation. Character level is a broad measure of a character's accumulated adventures and experiences, not a replacement for those individual progression systems.

Character XP should reward meaningful participation in the world rather than only combat or defeating enemies.

**Agreed XP sources include:**

- Combat and meaningful encounters.
- Exploration and discovering new locations.
- Completing quests and significant objectives.
- Social interaction, negotiation and resolving conflicts.
- Learning knowledge and uncovering important information.
- Survival and overcoming environmental challenges.
- Personal development and meaningful character experiences.
- Meaningful achievements in supernatural cultivation.

A character should be able to progress through different styles of play. A character focused on exploration, diplomacy, knowledge or survival should not be inherently disadvantaged compared with a character who primarily fights.

### 8.2 Relationship between Character XP and cultivation

**Agreed direction**

Cultivation can award Character XP, but Character XP cannot directly award cultivation mastery or breakthroughs.

This relationship is intentionally asymmetric because cultivation is a scarcer and more specialised form of progression than ordinary adventure experience.

Examples of cultivation-related achievements that may award Character XP:

- Achieving a meaningful improvement in mastery.
- Gaining an important insight into a power.
- Learning a significant technique.
- Completing a difficult breakthrough.
- Discovering a new cultivation method.

Ordinary repetitive cultivation should not automatically generate substantial Character XP. The achievement must be meaningful.

Character XP cannot be spent or converted into Magic mastery, Aura mastery, Spirit progression, Holy progression or breakthrough eligibility.

### 8.3 XP reward categories

**Proposed reward bands — working baseline:**

| Achievement category | Suggested Character XP |
|---|---:|
| Minor | 5–10 |
| Standard | 15–25 |
| Major | 30–50 |
| Exceptional | 60–100 |
| Legendary | 125–200 |

These values are provisional. They should be tested against the intended campaign length and character-level progression.

**Proposed cultivation-related XP examples:**

| Cultivation achievement | Suggested Character XP |
|---|---:|
| Routine practice | 0–5 |
| Meaningful mastery improvement | 5–15 |
| Significant insight | 15–30 |
| Learning an important technique | 15–35 |
| Realm, Circle, Star or Step breakthrough | 60–100 |
| Discovering a new cultivation method | 40–100 |

These are illustrative ranges, not automatic rewards. The engine should prevent the same achievement from being repeatedly rewarded through trivial repetition.

### 8.4 Preventing XP farming

**Agreed design principle:** XP should reward meaningful achievements, not repetitive actions performed solely to accumulate points.

The system should consider:

- Whether an event represents a meaningful achievement.
- Whether the character has already received a reward for the same achievement.
- Whether the activity involved a genuine challenge, discovery or development.
- Whether the player is repeating a trivial action without meaningful progression.
- Whether the achievement is significant in the context of the character and campaign.

There should not be an arbitrary requirement that every action must be dangerous or difficult. Social, intellectual and exploratory achievements can be valuable without combat.

The AI may propose that an event deserves XP, but the game engine validates and records the reward.

### 8.5 Character XP progression curve

**Proposed working baseline**

A simple progression curve has been suggested:

`XP required for next level = 100 + 50 × (current level − 1)`

Illustrative requirements:

| Level transition | XP required |
|---|---:|
| 1 → 2 | 100 |
| 2 → 3 | 150 |
| 3 → 4 | 200 |
| 4 → 5 | 250 |
| 5 → 6 | 300 |
| 6 → 7 | 350 |
| 7 → 8 | 400 |
| 8 → 9 | 450 |
| 9 → 10 | 500 |

This is a proposed starting curve, not a confirmed final formula. It should be evaluated through progression simulations and actual campaign play.

**Open:**

- Whether the curve should remain linear or become progressively steeper.
- Whether there should be a maximum character level.
- How quickly characters should level during different campaign styles.
- Whether different campaign settings should be able to configure progression speed.

## 9. Character levels and level-up rewards

### 9.1 Character level

**Agreed direction**

Character level represents broad adventure experience. It is separate from:

- Physical attributes and natural limits.
- Learned skills.
- Individual techniques and their proficiency.
- Talents.
- Magic, Aura, Spirit and Holy progression.
- Body Reformation.

A character can be high level without being a master swordsman or powerful cultivator. Equally, a specialised character may have exceptional skill or cultivation despite a relatively modest character level.

### 9.2 Level-up rewards

**Agreed direction**

Character level-ups should provide a meaningful sense of progression without automatically improving every other system.

A level-up should not automatically:

- Increase physical attributes.
- Increase skill proficiency.
- Grant technique mastery.
- Increase cultivation mastery.
- Grant supernatural breakthroughs.
- Heal existing injuries.
- Replenish health automatically.

These systems advance through their own activities and requirements.

**Proposed level-up rewards**

- Increase maximum HP according to the character's physical growth profile.
- Grant talent choices at designated character-level milestones.
- Record the character's new level and accumulated experience.

Other possible rewards, such as currency, equipment or special abilities, should come from the campaign and its achievements rather than being assumed as universal level-up rewards.

### 9.3 HP growth profiles

**Proposed working baseline**

Characters may have different health-growth profiles based on their physical constitution and development.

| Profile | Suggested HP gained per level |
|---|---|
| Frail | 1d4 |
| Average | 1d6 |
| Robust | 1d8 |

A Constitution modifier has been discussed as a possible influence, but Constitution is not currently one of the seven core physical attributes. Whether Endurance, Durability or another derived measure should influence HP growth remains open.

Any modifier system should avoid creating an eighth core attribute without a clear design reason. A minimum HP gain should be maintained if modifiers are eventually introduced.

### 9.4 Starting HP

**Agreed direction**

Starting health should not be a universal value of 100. Dal's example starting health at character level 1 is approximately 22 HP.

The user also favours a small amount of random variation in starting health.

**Proposed model**

A base health value combined with a small random roll could determine starting HP.

For example:

`Starting HP = Base Health + 1d6 + applicable modifier`

An illustrative Dal calculation could use a base of 18, a 1d6 roll and no additional modifier, producing 19–24 HP.

This is an example of the proposed approach, not a final universal formula.

### 9.5 Health, Durability and injuries

These concepts should remain distinct:

- **HP:** Overall capacity to withstand danger and remain functional during encounters.
- **Durability:** An underlying physical attribute representing resistance to physical trauma and stress.
- **Injuries:** Specific physical damage suffered by the character, tracked independently from HP.

Losing HP should not automatically imply a particular wound. Conversely, an injury may have lasting effects even after HP is restored.

The existing combat document defines the detailed injury and recovery system.

## 10. Talents

### 10.1 Purpose of talents

**Agreed direction**

Talents are distinctive advantages, aptitudes or capabilities that differentiate characters.

They are separate from attributes, skills and techniques:

- Attributes represent underlying capabilities.
- Skills represent learned disciplines.
- Techniques represent specific learned actions.
- Talents represent distinctive advantages or capabilities that influence how a character approaches certain situations.

Talents should not simply duplicate an attribute or provide a generic bonus to every relevant roll.

A character may have high Swordsmanship skill without being a Duelist. Another character may have the Duelist talent but still lack the skill required to defeat a highly experienced swordsman.

### 10.2 Talent effects

**Proposed talent effect types**

Talents may provide different kinds of benefits:

1. **Passive effects:** An ongoing advantage in a clearly defined area.
2. **Conditional effects:** An advantage that applies only when particular conditions are met.
3. **Unlock effects:** Access to a particular action, approach, interaction or capability that would otherwise be unavailable.
4. **Efficiency effects:** Improved use of time, resources or opportunities in a specific situation.

Talents should not all be implemented as flat numerical bonuses.

They should not automatically replace relevant skills, remove physical limitations, grant knowledge the character has not acquired or bypass supernatural cultivation requirements.

### 10.3 Talent ranks

**Proposed direction**

Most talents may have up to three ranks, while some specialised talents may have only one or two.

Increasing a talent's rank should deepen or expand its effect rather than simply repeat the same generic bonus.

Some talents may have prerequisites, including:

- Character level.
- Relevant physical attributes.
- Relevant skill proficiency.
- Specific achievements.
- Training or mentorship.
- Knowledge or experience gained in the world.

Some talents may be mutually exclusive when they represent genuinely different specialisations. This should be used selectively rather than imposed on every talent.

### 10.4 Talent acquisition

**Proposed acquisition milestones**

| Character level | Suggested talent reward |
|---:|---|
| 1 | Starting talent(s) determined by background |
| 2 | Talent choice |
| 5 | Talent choice |
| 10 | Talent choice |
| 15 | Talent choice |
| 20 | Major talent choice |

At a talent milestone, a character may either acquire a new eligible talent or improve an existing talent, subject to its rank limit and prerequisites.

Additional talents may be earned through exceptional achievements, discoveries, mentorship or other meaningful events in the world.

Level 20 is not an established maximum character level. It is simply the highest milestone currently included in this proposal.

The exact number of starting talents and the relationship between background and talent selection remain open.

### 10.5 Proposed talent catalogue

The following 24 talents form a first-pass catalogue. Their names, broad themes and categories are proposed. Their precise mechanical effects, prerequisites and rank progression still require specification and testing.

#### Physical talents

**1. Iron Constitution — 3 ranks**

Represents exceptional resilience to fatigue and demanding physical activity.

Potential effects include improved tolerance of sustained exertion and more efficient recovery from ordinary fatigue.

It should not automatically increase Endurance, Durability or maximum HP.

**2. Fleet-Footed — 3 ranks**

Represents exceptional movement coordination and the ability to move efficiently through changing environments.

Potential effects include improved manoeuvrability, acceleration in appropriate circumstances and movement through difficult terrain.

It should not replace Speed or Agility.

**3. Steady Hands — 2 ranks**

Represents exceptional fine motor control and precision.

Potential applications include delicate manipulation, detailed work and actions requiring exceptionally controlled hand movements.

**4. Pain Tolerance — 3 ranks**

Represents the ability to remain functional while experiencing pain.

Potential effects include maintaining concentration or continuing certain actions despite painful injuries.

It does not reduce the actual injury, eliminate its consequences or make otherwise fatal injuries survivable.

#### Combat talents

**5. Combat Instinct — 3 ranks**

Represents an ability to recognise threats and identify potential openings during combat.

Potential effects include improved awareness of unfamiliar opponents, emerging threats and changes in an opponent's behaviour.

It should not replace Reflexes, Senses or actual combat experience.

**6. Weapon Specialist — 3 ranks**

Represents dedicated specialisation with a particular weapon category.

Potential effects include access to specialised weapon options and improved understanding of the chosen weapon's tactical possibilities.

It does not directly increase the character's underlying weapon skill.

**7. Battlefield Awareness — 3 ranks**

Represents the ability to understand positioning and the broader flow of a group engagement.

Potential applications include recognising flanking opportunities, tracking multiple opponents and coordinating positioning.

**8. Duelist — 3 ranks**

Represents specialised ability in one-on-one combat.

Potential effects include recognising an opponent's patterns, identifying openings and adapting responses during a prolonged duel.

It should not guarantee victory against a more capable opponent.

#### Knowledge talents

**9. Quick Learner — 3 ranks**

Represents an aptitude for understanding and retaining new information.

Potential applications include connecting concepts, retaining instruction and adapting to unfamiliar knowledge.

It should not become an unrestricted multiplier for Character XP, skill gains or cultivation mastery.

**10. Scholar — 3 ranks**

Represents an aptitude for research, written knowledge and understanding historical or academic material.

Potential applications include interpreting texts, connecting historical information and conducting structured research.

**11. Analytical Mind — 2 ranks**

Represents an aptitude for recognising patterns, inconsistencies and relationships between pieces of information.

Potential applications include investigating complex situations and identifying contradictions in evidence.

**12. Arcane Curiosity — 2 ranks**

Represents a particular aptitude for recognising and investigating magical phenomena.

Potential applications include noticing unusual magical properties, asking productive questions and approaching unfamiliar magical knowledge.

It does not automatically grant Magic mastery or the ability to cast spells.

#### Exploration talents

**13. Keen Observer — 3 ranks**

Represents an aptitude for noticing details that others might overlook.

Potential applications include identifying subtle environmental changes, concealed details and unusual patterns.

**14. Pathfinder — 3 ranks**

Represents an aptitude for navigation and understanding terrain.

Potential applications include recognising routes, planning journeys and identifying environmental navigation challenges.

**15. Survival Instinct — 3 ranks**

Represents an aptitude for recognising and responding to environmental threats.

Potential applications include anticipating dangerous situations, identifying survival risks and adapting to difficult conditions.

**16. Treasure Hunter — 2 ranks**

Represents an aptitude for recognising potential valuables and concealed opportunities.

Potential applications include identifying hidden compartments, unusual mechanisms and overlooked caches.

It should not guarantee the discovery of treasure where none exists.

#### Social talents

**17. Silver Tongue — 3 ranks**

Represents an aptitude for communication, persuasion and adapting language to different audiences.

Potential applications include negotiating, presenting arguments and finding effective ways to communicate.

It does not guarantee that another character will agree or override their motivations.

**18. Natural Leader — 3 ranks**

Represents an aptitude for coordinating people and encouraging cooperation.

Potential applications include maintaining group cohesion, coordinating complex activities and helping groups respond to difficult situations.

**19. Empathetic — 2 ranks**

Represents an aptitude for recognising emotional cues and understanding other people's possible motivations.

It does not grant certainty about another character's thoughts or feelings.

**20. Intimidating Presence — 2 ranks**

Represents an ability to use presence, confidence and assertiveness to create social pressure.

It does not guarantee fear or obedience.

#### Utility talents

**21. Resourceful — 3 ranks**

Represents an aptitude for finding unconventional uses for available objects and materials.

Potential applications include improvising tools, identifying alternative solutions and making effective use of limited resources.

**22. Improviser — 2 ranks**

Represents an ability to adapt plans and respond creatively when circumstances change.

Potential applications include exploiting unexpected opportunities and finding alternative approaches when an initial plan fails.

**23. Merchant's Eye — 3 ranks**

Represents an aptitude for recognising the value, quality and potential of goods.

Potential applications include assessing merchandise, recognising opportunities in trade and understanding commercial situations.

**24. Animal Affinity — 2 ranks**

Represents an aptitude for understanding animal behaviour and establishing trust with suitable animals.

It does not guarantee that an animal will become friendly, obedient or domesticated.

### 10.6 Talent design constraints

**Proposed design rules**

- Talents should create meaningful differences between characters.
- Talents should not make skills or attributes irrelevant.
- Talents should not grant automatic success.
- Talent effects should be specific enough for the game engine to validate.
- Talent ranks should provide meaningful development rather than arbitrary numerical inflation.
- Acquiring a talent should not automatically grant knowledge, techniques or supernatural mastery unless that is explicitly part of the talent's defined effect.
- Talents should work within the established d20 resolution system without introducing a separate, incompatible resolution mechanic.

**Open questions**

- Final mechanical effects for each talent.
- Exact prerequisites and rank progression.
- Whether some talents should be available only through world achievements or mentorship.
- Whether background talents are fixed, selected or generated from character creation.
- Whether talent acquisition should ever be possible outside level milestones without a significant achievement.

## 11. Character example: Dal

**Agreed character foundation**

- 25 years old; slightly taller and more muscular than average.
- Light brown hair; generally unremarkable at first glance, but handsome on closer inspection.
- Family back home consists of his mother, sister, niece and nephew.
- Swordsman, taught by his father, who was a slightly better than average knight. Dal received several years of regular sword training from him. Father's current status is unknown.
- Dal carries his father's sword. It is a pretty good sword, despite his father being only a slightly above-average knight. The exact sword type, provenance, construction, condition and any special properties are unknown; do not assume it is magical or legendary.
- Already feels some Aura but does not yet understand it.
- His mother was very sensitive to spirits.
- He has different forms of connection to all four powers, but these do not grant automatic proficiency.
- He is exceptionally kind; Holy potential is connected to that nature and he healed insects as a child.
- Magic is the only power he intentionally pursues at the start, driven by curiosity about the world's mysteries.
- His swordsmanship is foundational to his identity, but the four powers are not required to be channelled through his sword.
- Dal has a balanced athletic physique: strong, flexible, agile and well-conditioned, without being especially bulky. His lack of a bulky build must not be interpreted as weakness.
- The idea of discovering a deeper Original Power is a possible long-term investigation, not a guaranteed destiny or prophecy.

**Important:** Do not invent the father's fate, or turn Dal's potential into automatic mastery or guaranteed plot outcomes.

## 12. Dal — provisional starting physical profile

**Agreed character clarification:** Dal has an athletic, balanced build. Years of regular sword training have developed functional strength, flexibility, agility, speed, endurance and reflexes. He is not a bulky strength specialist, but he is not weak.

**Proposed starting attribute values (subject to testing):**

| Attribute | Value | Rationale |
|---|---:|---|
| Strength | 21 | Well-developed functional strength |
| Agility | 25 | Particularly strong coordination, flexibility and body control |
| Speed | 23 | Good movement and acceleration |
| Endurance | 23 | Conditioning from sustained training |
| Durability | 20 | No exceptional resistance to trauma established |
| Reflexes | 24 | Developed through repeated sword practice |
| Senses | 18 | No special sensory training established |

These values are current capabilities, not natural limits. They should not imply that increasing one attribute necessarily reduces another.

**Proposed Swordsmanship:** 42/100, reflecting several years of regular instruction. This is a working estimate, not a confirmed final value. His actual combat experience remains unspecified.

**Father's sword:** Record as a pretty good quality sword currently carried by Dal. Do not assign numerical bonuses, magical properties, legendary status or a detailed history until those are established.

**Open:** Dal's exact starting techniques, combat experience, equipment beyond his father's sword, and whether Weapon Specialist is an appropriate starting talent. Weapon Specialist has been suggested but is not agreed.

## 13. Open questions and future work

The following items remain unresolved and should not be silently treated as established mechanics:

- Whether the seven physical attributes are the final complete set.
- Final descriptive attribute bands and numerical balance.
- Natural-limit calculation and the precise effect of exceptional interventions.
- Training-gain formula, time units, fatigue and recovery mechanics.
- How much combat contributes to physical attribute growth.
- Body Reformation compatibility, risks, categories and consequences.
- Final skill catalogue and skill progression formula.
- Technique acquisition and proficiency calculations.
- Exact instructor qualification and teaching requirements.
- Character XP reward values and progression curve.
- Maximum character level, if any.
- HP growth profiles, starting HP formula and any attribute-derived modifiers.
- Talent milestone schedule and starting talent rules.
- Mechanical effects, prerequisites and rank progression for each talent.
- Dal's final starting techniques, combat experience and talent selection.

The next development step should be to test the interaction between character XP, character levels, HP growth and talent milestones using a few representative character profiles. This should happen before locking the numerical progression values.

## 14. v0.8 working baseline — growth by use from fights (tested)

**Status:** Implemented in `engine/growth.js` and the app. Numbers are tunable. Consistent with §9.2: level-ups do not raise attributes or skills.

### 14.1 What a finished fight teaches

| Threat tier of the fight | Weapon skill points (before diminishing returns) |
|---|---:|
| Trivial | 0 |
| Fair | 1 |
| Dangerous | 2 |
| Deadly | 3 |

- Losing or fleeing teaches half.
- Diminishing returns: skill gain × (1 − skill / 100).
- Attributes grow at 30% of that rate, scaled by (1 − attribute / natural limit). The weapon's main attribute gets the full share; the secondary attribute and Reflexes get half.
- Default natural limit for physical attributes: 35 (highly trained human), until heroes have their own.
- Base attributes are never overwritten; training is stored separately. `effective = base + training`.

### 14.2 Pacing (simulation, 120 fair fights, default hero)

| Fights | Swordsmanship | Agility | Strength |
|---:|---:|---:|---:|
| 0 | 40 | 20 | 20 |
| 20 | ~50 | ~22 | ~21 |
| 50 | ~62 | ~25 | ~23 |
| 120 | ~80 | ~29 | ~26 |

Effect on threat: after about 50 fights bandits become trivial and the knight drops from deadly to dangerous; bears and brutes go from deadly to fair.

### 14.3 Level-up

Per §9.2–9.3, a level-up grants HP by growth profile (Average 1d6). `growth.levelUpHp()` implements this. **Open:** the app's existing level-up modal still offers its older boons and has not yet been switched to this rule.

**Open:** growth from training outside fights, instructors, and whether victories against trivial foes should give any Character XP.
