# Core Design Principles

**Status:** Mixed — see individual labels  
**Version:** 0.1

## 1. Product vision

**Agreed direction**

DAL's Inn is a free, AI-driven fantasy RPG inspired by tabletop role-playing games and cultivation / fantasy adventure traditions. It aims to provide broad player freedom, a persistent world and an AI Game Master.

The game itself is intended to be free. Players may provide their own AI API keys; external AI providers may charge for API usage. “Free game” must not be represented as “zero external AI cost”.

The project is intended to be open source and community-friendly.

## 2. Foundational design principles

### 2.1 AI Game Master and deterministic game engine

**Agreed direction**

- The AI Game Master handles narrative, dialogue, interpretation of player intent, world content and proposed entity updates.
- The deterministic game engine owns mechanical rules and state changes.
- The engine validates and applies changes to health, injuries, inventory, currency, experience, progression, combat and other rule-governed systems.
- The AI must not unilaterally invent mechanical outcomes that bypass the rules engine.

### 2.2 Player freedom with consistent rules

**Agreed direction**

Players should be able to attempt creative actions. Freedom does not mean every action automatically succeeds. Outcomes should follow the established rules, character capabilities and circumstances.

### 2.3 Distinct systems should remain distinct

**Agreed direction**

Do not collapse different systems into interchangeable energy bars or generic stat bonuses. Physical development, skills, techniques, supernatural cultivation and body reformation have separate purposes and rules.

### 2.4 Potential is not proficiency

**Agreed direction**

Having potential, a blessing, an inherited connection or an unusual trait does not automatically grant knowledge, control or mastery.

### 2.5 Avoid destiny-by-stat

**Agreed direction**

Rare traits may attract attention, superstition, admiration, suspicion or envy. They must not dictate a character's morality, personality, destiny or guaranteed eventual power. Prophecies built around rare Aura colours are not part of the intended design.

## 3. Design status discipline

Every substantial rule should be labelled:
- **Agreed**
- **Proposed**
- **Open**
- **Deprecated**

A proposal should only become agreed after explicit acceptance. Where a user has accepted a broad direction but not its exact numbers, record the direction as agreed and the numerical details as open or proposed.

## 4. Testing philosophy

**Proposed**

Use small, representative scenarios to test interacting mechanics before implementing large content catalogues. Combat, progression, training and economy should be tested for edge cases, exploits and unintuitive results.

## 5. Open questions

- Final rules for world simulation frequency and background progression.
- Detailed player freedom / consequence boundaries.
- Licensing choices for code, artwork and community-created content.
- Exact deployment and provider onboarding approach.
