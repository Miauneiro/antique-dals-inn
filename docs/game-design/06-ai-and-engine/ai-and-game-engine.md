# AI Game Master and Deterministic Engine

**Status:** Agreed architectural direction; detailed contracts remain open  
**Version:** 0.3

## 1. Responsibility boundary

**Agreed direction**

DAL's Inn separates narrative intelligence from authoritative game mechanics.

The AI Game Master provides the narrative and interprets player intent. The deterministic game engine owns the rules, validates actions, resolves mechanics and maintains authoritative game state.

The AI may propose actions and outcomes, but it must not directly decide mechanical results outside the rules engine.

### 1.1 AI Game Master

**Responsibilities**

- Narrative prose and scene presentation.
- Dialogue and character voice.
- Interpreting player intent and determining what the player is trying to accomplish.
- Proposing plausible actions and consequences.
- Identifying relevant actions, targets and potential interactions.
- Generating world content, NPCs, creatures, quests and descriptive details.
- Proposing updates to entity knowledge and narrative records.
- Narrating the results of validated game-engine actions.
- Maintaining narrative continuity using the campaign and entity information provided to it.

The AI should be capable of interpreting creative or unconventional player actions rather than restricting players to a fixed list of predefined commands.

For example, a player may attempt to distract a guard by creating a disturbance somewhere else. The AI can interpret the intent and propose a mechanically meaningful action, even if the player has not selected a predefined interaction.

However, whether the action succeeds, what it costs and what mechanical consequences follow are determined by the engine.

### 1.2 Deterministic game engine

**Responsibilities**

- Validating actions against established rules.
- Determining whether prerequisites and conditions are satisfied.
- Combat and dice resolution.
- Deriving action ratings from relevant character capabilities.
- Health, damage, injuries and recovery.
- Attributes, natural limits and physical development.
- Skills, techniques and talents.
- Character XP and character-level progression.
- Magic, Aura, Spirit and Holy progression.
- Cultivation requirements and breakthrough validation.
- Inventory, equipment and currency.
- Resource costs and limits.
- Armour, conditions and other mechanical consequences.
- Applying validated state changes.
- Maintaining authoritative world and campaign state.
- Validating knowledge and codex updates against actual events.
- Persistence, save data and migration.

The engine is the authoritative source for mechanical state.

It must not rely on the AI's narrative description as proof that an action succeeded or a progression requirement was fulfilled.

### 1.3 Separation of narrative and mechanics

The AI and engine should collaborate, but neither should silently assume the other's responsibilities.

For example:

- The AI may describe a character attempting a powerful sword technique; the engine checks whether the character knows it and meets its requirements.
- The AI may propose that an attack connects; the combat engine performs the opposed d20 resolution.
- The AI may narrate an opponent being wounded; the engine calculates damage, armour interaction and injury consequences.
- The AI may describe a character gaining insight into Aura; the progression system checks whether this warrants mastery or breakthrough progress.
- The AI may describe a merchant offering a reward; the engine validates and applies any resulting inventory or currency changes.
- The AI may suggest that an NPC recognises the player; the knowledge system checks whether the NPC has relevant information or a valid reason to recognise them.

The AI should not invent mechanical bonuses, bypass prerequisites or grant rewards merely because they would make a narrative more convenient.

### 1.4 World generation and validation

The AI may generate new world content, including NPCs, creatures, quests and descriptive information.

However, persistent content must be registered and validated before it becomes authoritative campaign state.

For example, the AI may propose a new NPC with a name, background, personality, location and relationships. The game must establish the corresponding entity record and stable identifier.

Generated content should not create broken references, duplicate identities or impossible mechanical values.

The exact validation rules for generated world content remain open.

## 2. Proposed interaction pattern

The following is the proposed interaction flow between the player, AI Game Master and game engine.

1. **Player submits an action.** The player describes what they want to do in natural language.

2. **AI interprets intent.** The AI identifies the intended action, relevant target, context and expected outcome. If an essential detail is ambiguous, it may ask the player to clarify before proceeding.

3. **AI proposes a structured action.** The AI converts the interpreted intent into a proposed action that the engine can evaluate. The exact request schema remains open.

4. **Engine validates the action.** The engine checks prerequisites, character capabilities, target validity, available resources, current conditions and applicable rules.

5. **Engine resolves the action.** The engine calculates the outcome using the relevant deterministic rules and engine-managed random rolls where applicable.

6. **Engine applies state changes.** Validated changes are applied to the appropriate character, entity, inventory, resource or world records.

7. **Engine records the event.** Significant outcomes are recorded in the campaign's event history and associated entity records.

8. **AI receives the authoritative result.** The AI receives the validated outcome and relevant consequences.

9. **AI narrates the result.** The AI presents the result naturally while respecting the actual mechanical outcome.

10. **Relevant knowledge and codex records are updated.** Proposed knowledge updates are checked against the event and what the relevant character could reasonably have learned.

### 2.1 Structured action proposals

**Proposed direction**

AI-generated actions should eventually use structured representations rather than relying exclusively on free-form text.

A proposed action may need to identify:

- Acting entity.
- Intended action.
- Target or targets.
- Relevant objects or equipment.
- Intended approach.
- Relevant context.
- Expected interaction type.
- Additional information required for rule evaluation.

These are conceptual fields, not a confirmed API schema.

The engine should be able to reject an invalid proposal or return a reason why it cannot be performed.

An invalid action must not become successful merely because the AI has already narrated it as successful.

### 2.2 Validation and resolution

The engine determines which rules apply to the proposed action.

Depending on the action, this may involve:

- Attribute requirements.
- Skill proficiency.
- Technique knowledge and prerequisites.
- Talent effects.
- Equipment and available resources.
- Character level or other progression requirements.
- Cultivation level and mastery.
- Current injuries and conditions.
- Distance, positioning and environmental circumstances.
- Rules specific to the interaction or target.

Not every action uses every system.

For example, an ordinary conversation does not require combat calculations, while a sword attack may involve attributes, Swordsmanship, a technique, weapon characteristics, injuries, positioning and an opposed d20 check.

### 2.3 Authoritative action results

**Agreed direction**

The engine returns the authoritative result of an action.

The AI uses that result to produce the narrative.

The result should contain enough information for the AI to describe what happened without calculating the mechanics a second time.

For combat, this may include:

- Whether the attack succeeded.
- Relevant opposed-check result.
- Critical outcome, if applicable.
- Impact location.
- Damage and armour interaction.
- HP changes.
- Injuries and conditions.
- Resource changes.
- Relevant event references.

The precise response structure remains open.

The AI should not contradict the returned result. If the engine determines that an attack missed, the AI must not narrate that it wounded the target.

## 3. State integrity

**Agreed direction**

Mechanical state must be validated by the engine. AI-generated text is not authoritative state.

### 3.1 Examples

- AI may propose that an attack hits; the combat engine resolves it.
- AI may describe a reward; the engine validates and applies the item or currency change.
- AI may suggest an NPC learned something; the knowledge system validates what evidence or event supports the update.
- AI may propose a power breakthrough; the progression system checks mastery and discipline-specific requirements.
- AI may suggest that the character improved a physical attribute; the training system checks whether the activity and progression rules justify the gain.
- AI may describe an injury being treated; the recovery system checks treatment, severity and remaining consequences.
- AI may propose that a creature has been studied; the discovery system checks what the character actually observed or learned.

### 3.2 Authoritative records

**Agreed direction**

The engine maintains authoritative mechanical records.

The AI should receive relevant information and return proposals, not overwrite those records directly.

The following should be treated as authoritative engine-managed state:

- Character attributes and derived capabilities.
- Skills, techniques and talents.
- Character XP and character level.
- Cultivation mastery and breakthroughs.
- HP, injuries and ongoing conditions.
- Inventory, equipment and currency.
- Resource levels and consumption.
- Quest and objective state.
- Persistent entity state.
- Validated campaign events.
- Validated character and NPC knowledge.

Narrative descriptions may provide context, but they do not replace these records.

### 3.3 Knowledge integrity

The world-and-campaign system distinguishes:

1. Objective world truth.
2. What an NPC knows, believes or misunderstands.
3. What the player character knows.
4. What the player as a human user has seen through the interface.

The AI must respect these information boundaries.

For example, the AI may know that a creature has a hidden weakness because the engine supplies that information as objective world truth. That does not mean the player character or an NPC can automatically act on that knowledge.

Any knowledge update must be supported by an appropriate event or evidence.

### 3.4 Event validation

**Proposed direction**

Significant state changes should be associated with identifiable events.

Potential examples include:

- Combat action resolved.
- Injury received.
- Item acquired.
- Currency exchanged.
- Quest objective completed.
- NPC relationship changed.
- Cultivation mastery increased.
- Breakthrough achieved.
- Creature studied.
- New location discovered.

An event should provide a traceable explanation of why a state change occurred.

The exact event format and whether all state changes must be event-sourced remain open.

### 3.5 Preventing duplicate and contradictory changes

**Proposed reliability requirement**

The system should guard against duplicate state changes caused by repeated requests, retries or AI-generated proposals.

For example, a repeated response must not grant the same quest reward or Character XP twice when it represents the same validated event.

Likewise, an AI retry should not accidentally apply the same damage, consume the same resource twice or advance the same breakthrough twice.

The exact mechanism, including unique action identifiers and idempotency rules, remains open.

## 4. Memory and retrieval

Use relevant campaign and entity memory rather than placing the entire world history into every AI prompt.

**Proposed retrieval context:**

- Current scene and nearby entities.
- Relevant NPC, creature and location records.
- Recent events.
- Character knowledge and capabilities.
- Relevant campaign state.
- Applicable rules and constraints.
- Relevant outstanding quests or objectives.

### 4.1 Context assembly

The AI should receive the information needed for the current interaction.

For example, a conversation with a recurring NPC may require:

- NPC identity and current circumstances.
- Relationship with the player character.
- Relevant shared history.
- What the NPC knows about current events.
- What the NPC believes or misunderstands.
- Relevant faction and quest information.

A combat encounter may require a different context, including:

- Character capabilities.
- Known techniques.
- Equipment.
- Injuries and conditions.
- Relevant opponent information.
- Encounter circumstances.

The context should be relevant to the action and scene rather than a full dump of campaign data.

### 4.2 Memory layers

**Proposed direction**

The AI may use several complementary memory layers:

- Campaign summary and current state.
- Per-entity records.
- Event history and chronicle.
- NPC and creature knowledge.
- Player-character knowledge.
- Periodic memory consolidation.

Each layer has a distinct purpose.

A compact summary should not replace authoritative entity records or event history.

### 4.3 Memory consolidation

Periodic consolidation should preserve important facts and distinguish objective truth from beliefs and player knowledge.

It must not:

- Turn rumours into confirmed facts without evidence.
- Convert an NPC's false belief into objective world truth.
- Remove important campaign developments.
- Invent events to fill gaps in the narrative.
- Grant the player character knowledge they never acquired.
- Replace a validated event with an unsupported AI summary.

The AI may assist with organising or summarising information, but the system must preserve the underlying validated records.

Exact consolidation triggers, validation and retention rules remain open.

### 4.4 Codex and discovery updates

Beastpedia, Characterpedia and other knowledge collections should be updated from validated events.

The AI can propose that a character has discovered something, but the game must determine whether the event provides sufficient evidence.

For example, seeing a creature does not automatically reveal its weaknesses, full capabilities or history.

The discovery system should update only the knowledge justified by the character's experience.

## 5. Reliability requirements

The architecture must be sufficiently reliable to support long-running campaigns and persistent world state.

The following are proposed engineering requirements.

### 5.1 Data integrity

- Stable IDs for entities and events.
- Structured records for authoritative game state.
- Schema validation for AI-proposed updates.
- Explicit separation between narrative text and authoritative state.
- Explicit validation of progression and resource changes.
- Protection against duplicate state changes.
- Consistent handling of references between entities.
- Versioned save data and migrations.

### 5.2 Rule resolution

- Deterministic rule calculations where possible.
- Controlled handling of random rolls.
- Explicit limits and prerequisites.
- Reproducible tests for formulas and progression.
- Consistent application of rules regardless of narrative wording.
- No direct mechanical authority granted to generated prose.

Random outcomes are compatible with deterministic rule resolution when the engine controls the random process and records enough information to reproduce or investigate a result.

The exact random-number generation and replay model remain open.

### 5.3 AI request and response validation

AI-generated proposals should be validated before the engine acts on them.

The system should account for:

- Missing required information.
- Invalid entity references.
- Unsupported actions.
- Invalid resource requests.
- Impossible progression changes.
- Contradictory proposed state updates.
- Responses that do not match the expected structure.
- Narrative output that conflicts with the authoritative result.

An invalid AI response should not corrupt campaign state.

### 5.4 Error handling

The architecture must handle failures without losing or corrupting authoritative state.

Potential failures include:

- AI provider unavailable.
- Network interruption.
- Invalid AI response.
- Engine validation failure.
- Persistence failure.
- Expired or invalid API credentials.
- Failed save migration.
- Partial or repeated requests.

The system should distinguish between a failed AI generation, a rejected player action and a failed state update.

A failed narrative request must not silently consume resources or partially apply a game action.

Exact retry, rollback and recovery behaviour remains open.

### 5.5 Persistence and migration

- Save data should be versioned.
- Changes to data structures should have explicit migration rules.
- Migrations should preserve existing campaign information.
- Failed migrations should not silently overwrite valid saves.
- Entity references and event history should remain consistent after migration.
- Export/import should preserve the relevant campaign state and identity.

The exact persistence model and file format remain open.

### 5.6 Testing and diagnostics

The engine should support tests independently of AI narrative generation.

Important calculations should be verifiable without requiring an AI provider.

The system should make it possible to investigate why an action succeeded, failed or changed the game state.

Useful diagnostic information may include:

- Proposed action.
- Validation result.
- Relevant rule inputs.
- Action ratings.
- Random results.
- State changes.
- Event identifiers.
- Rejection reasons.

This information is primarily for development, testing and debugging. It does not all need to be exposed to the player.

## 6. AI provider integration and API keys

**Agreed product direction**

DAL's Inn is intended to be free. Players may provide their own AI API keys, and external AI providers may charge for their API usage.

The game being free does not mean that external AI usage necessarily has zero cost.

### 6.1 Provider abstraction

**Proposed direction**

The AI integration should avoid making the game dependent on a single AI provider.

A provider abstraction would allow the application to communicate with different supported AI services through a consistent internal interface.

The exact abstraction, supported providers and compatibility requirements remain open.

### 6.2 User API keys

**Agreed direction**

Players may supply their own AI API keys to use external providers.

The application should make clear which provider is being used and that external usage costs may apply.

**Open:** Exact key configuration, storage, security and provider onboarding design.

API credentials must be treated as sensitive configuration rather than campaign data. They should not be included in AI prompts, narrative records or exported campaign files.

### 6.3 Provider failures

The application should account for provider outages, rate limits, invalid credentials and network failures.

These failures should not corrupt the player's campaign or cause mechanical state changes to be applied twice.

The exact fallback behaviour and user-facing error handling remain open.

## 7. Testing strategy

**Proposed approach**

The deterministic engine should be tested independently of the AI Game Master wherever possible.

The purpose is to verify that the rules produce consistent results before relying on narrative generation to present them.

### 7.1 Mechanical tests

Test individual systems and their interactions:

- Attribute calculations and natural limits.
- Skill and technique prerequisites.
- Talent effects.
- Combat action ratings.
- Opposed d20 checks.
- Critical results.
- Damage and armour interaction.
- HP, injuries and conditions.
- Healing and recovery.
- Character XP rewards.
- Character-level progression and HP growth.
- Cultivation mastery and breakthrough requirements.
- Inventory, currency and resource consumption.

### 7.2 Cross-system tests

Test interactions that could create exploits or inconsistent progression.

Examples:

- A character cannot gain Swordsmanship merely because their Strength is high.
- Character XP does not directly increase Aura, Magic, Spirit or Holy mastery.
- A cultivation achievement may award Character XP when it meets the reward rules.
- A character level-up does not automatically heal existing injuries.
- A talent does not bypass a skill or technique prerequisite unless explicitly defined.
- Aura reinforcement does not permanently increase physical attributes.
- Repeated trivial activities do not generate unlimited XP or training gains.
- A combat result does not apply the same damage or resource cost twice.

### 7.3 AI integration tests

Test the interaction between the AI and engine.

Examples:

- The AI proposes an action that the character cannot perform.
- The AI proposes a valid creative action not represented by a predefined command.
- The AI incorrectly describes an attack as successful when the engine resolves a miss.
- The AI proposes a reward that is not supported by the event.
- The AI suggests that an NPC knows information they never acquired.
- The AI proposes an unsupported creature discovery or codex update.
- The provider returns malformed or incomplete structured output.

The engine must preserve authoritative state in all these cases.

### 7.4 Persistence tests

Test that campaigns retain their integrity across:

- Saving and loading.
- Application restarts.
- Export and import.
- Schema migrations.
- Failed writes and interrupted requests.
- Repeated requests and retries.
- Long-running campaign histories.

### 7.5 Representative campaign tests

Use representative characters and situations to verify that the architecture works across different play styles.

The combat balance test already identifies three useful profiles:

1. Dal: capable swordsman, moderately trained physically, latent Aura potential.
2. Heavily armoured knight: physically strong, experienced and protected by quality armour.
3. Highly trained assassin: exceptionally skilled and agile, without supernatural powers.

Similar representative scenarios should be used for progression, exploration, social interaction, knowledge and persistent-world behaviour.

The goal is to ensure the architecture supports different forms of gameplay without requiring the AI to become the authority over game mechanics.

## 8. Open questions

The following architectural details remain unresolved:

- Exact AI tool/action schema.
- Exact engine request and response contracts.
- Provider abstraction and supported AI providers.
- User API-key configuration, storage and security.
- Prompt and context assembly strategy.
- Context relevance and retrieval limits.
- Retry and failure behaviour when an AI provider is unavailable.
- Handling of ambiguous player actions.
- Event sourcing versus direct state mutation.
- Event schema, identifiers and idempotency rules.
- Save versioning and migration policy.
- Random-number generation and reproducible combat resolution.
- Ruleset configuration and mod support.
- Validation and approval of AI-generated world content.
- Memory consolidation triggers and validation.
- Separation of objective truth, NPC knowledge and player-character knowledge at the implementation level.
- How the engine exposes validated results to the AI without exposing unnecessary hidden information.
- Whether some mechanical operations can be completed without an AI request.

The architectural direction is established: the AI Game Master handles narrative and interpretation, while the deterministic engine owns mechanics, validation and authoritative state.

The detailed contracts, provider integrations, persistence strategy and testing framework should be developed incrementally. They must preserve this responsibility boundary as the game grows.