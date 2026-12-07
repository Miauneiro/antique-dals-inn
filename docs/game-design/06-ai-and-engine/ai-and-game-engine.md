# AI Game Master and Deterministic Engine

**Status:** Agreed architectural direction; detailed contracts remain open  
**Version:** 0.1

## 1. Responsibility boundary

**Agreed direction**

### AI Game Master

Responsible for:
- Narrative prose and scene presentation.
- Dialogue and character voice.
- Interpreting player intent.
- Proposing plausible actions and consequences.
- Generating world content, NPCs, creatures, quests and descriptive details.
- Proposing updates to entity knowledge and narrative records.

### Deterministic game engine

Responsible for:
- Validating actions against rules.
- Combat and dice resolution.
- Health, damage, injuries and recovery.
- Attributes, skills and progression.
- Inventory, equipment and currency.
- Resource costs and limits.
- Applying validated state changes.
- Persistence and migration.

The AI should not directly decide mechanical outcomes outside the rules engine.

## 2. Proposed interaction pattern

1. Player submits an action.
2. AI interprets intent and proposes a structured action.
3. Engine validates prerequisites and available resources.
4. Engine calculates the outcome using deterministic rules and random rolls where applicable.
5. Engine applies validated state changes.
6. AI receives the result and narrates it.
7. Relevant event and entity records are updated.

Exact request/response schemas are open.

## 3. State integrity

**Agreed direction**

Mechanical state must be validated by the engine. AI-generated text is not authoritative state.

Examples:
- AI may propose that an attack hits; the combat engine resolves it.
- AI may describe a reward; the engine validates and applies the item or currency change.
- AI may suggest an NPC learned something; the knowledge system validates what evidence or event supports the update.
- AI may propose a power breakthrough; the progression system checks mastery and discipline-specific requirements.

## 4. Memory and retrieval

Use relevant campaign and entity memory rather than placing the entire world history into every AI prompt.

Proposed retrieval context:
- Current scene and nearby entities.
- Relevant NPC/creature/location records.
- Recent events.
- Character knowledge and capabilities.
- Applicable rules and constraints.

Periodic consolidation should preserve important facts and distinguish objective truth from beliefs and player knowledge.

## 5. Reliability requirements

Proposed requirements:
- Stable IDs for entities and events.
- Schema validation for AI-proposed updates.
- Explicit error handling for invalid actions.
- Versioned save data and migrations.
- Event logs for important state transitions.
- Deterministic rule calculations where possible.
- Reproducible tests for formulas and progression.
- Clear separation between narrative text and authoritative game state.

## 6. Open questions

- Exact AI tool/action schema.
- Provider abstraction and user API-key handling.
- Prompt and context assembly strategy.
- Retry and failure behaviour when an AI provider is unavailable.
- Event sourcing versus direct state mutation.
- Save versioning and migration policy.
- Ruleset configuration and mod support.
