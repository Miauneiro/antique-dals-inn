# World and Campaign Systems

**Status:** Foundational direction with open implementation details  
**Version:** 0.3

## 1. Persistent world

**Agreed direction**

The world should persist beyond the immediate player interaction. NPCs, creatures, factions, quests and locations can react to events and retain relevant history.

The world should feel like an ongoing place rather than a sequence of disconnected encounters. Characters should have histories, relationships, motivations and circumstances that can evolve as the campaign progresses.

The AI Game Master can propose narrative changes and entity updates, but the deterministic engine validates mechanical state changes.

### 1.1 Persistent entities

The world contains entities with their own identities and state. These include:

- NPCs and characters.
- Creatures.
- Factions.
- Locations.
- Quests.
- Items and significant objects.

Entities may interact with one another and change as a consequence of campaign events.

Examples include:

- An NPC remembering an encounter with the player character.
- A faction reacting to an important event or a change in its leadership.
- A creature population being affected by hunting, conflict or other world events.
- A location changing because of destruction, construction, occupation or other developments.
- A quest changing as objectives are completed, discovered or made impossible.
- An item changing ownership, location, condition or significance.

These are examples of the intended persistent-world behaviour, not a requirement that every entity be simulated continuously.

### 1.2 Campaign continuity

**Agreed direction:** Relevant events and changes should persist across player interactions.

A campaign should retain its identity, history and current state. Returning to a campaign should not arbitrarily reset NPCs, creatures, factions, quests or locations to their initial conditions.

The campaign's current state and its historical events are related but distinct:

- **Current state** describes what is true now within the campaign.
- **Event history** records significant events that led to the current state.

The system should preserve enough history to maintain continuity without requiring the AI to reread the entire campaign history during every interaction.

### 1.3 World simulation while the player is away

**Open**

The intended world is persistent, but the exact rules for what happens while the player is not interacting with the campaign have not been established.

Possible approaches include:

- Only updating the world when relevant events occur.
- Processing selected background developments when the player returns.
- Simulating certain NPC, faction or world activities according to schedules.
- Using a combination of event-driven changes and limited background simulation.

The cadence, scope and computational cost of background simulation require further design.

Persistence should not automatically imply that every entity needs continuous real-time simulation.

## 2. Entity memory

**Proposed entity categories**

- NPCs and characters.
- Creatures.
- Factions.
- Locations.
- Quests.
- Items and significant objects.

Use structured records with stable entity identifiers.

An entity's identity should remain consistent even when its location, appearance, relationships, role or circumstances change.

For example, an NPC should not become an unrelated new entity simply because they move to another location or acquire a different role.

### 2.1 Stable entity identifiers

**Proposed direction**

Every significant entity should have a stable identifier.

The identifier should be independent of its displayed name, description or current location.

This helps prevent ambiguity when:

- Two NPCs have similar or identical names.
- An NPC changes their name or title.
- A creature is encountered repeatedly.
- A faction changes its leadership.
- An item changes ownership.
- A location changes its name or political status.

References between entities should use their identifiers rather than depending solely on names in narrative text.

### 2.2 Structured entity records

**Proposed direction**

Store entity information in structured records instead of relying exclusively on free-form narrative descriptions.

A record may contain information such as:

- Stable entity ID.
- Entity category.
- Name and known aliases.
- Canonical identity and description.
- Current state.
- Current location, where applicable.
- Relationships with other entities.
- Relevant history and event references.
- What the entity knows, believes or misunderstands.
- Discovery and codex information.
- Associated visual assets, where applicable.

The precise schema should vary by entity category. A creature, faction, NPC and location do not require identical fields.

Not every piece of information needs to be loaded into the AI's context whenever an entity is referenced.

### 2.3 Persistence technology

**Proposed direction**

A database such as IndexedDB or an equivalent structured persistence layer is preferable to treating every entity as an unrelated physical file.

This allows the game to manage entity records, references, event history and campaign state in a more consistent way.

Export and import can still use a readable file-like structure.

The underlying storage model and the exported campaign format do not need to be identical.

**Open:** Exact database schema, indexing strategy, record relationships and export/import format.

## 3. Knowledge layers

Keep separate:

1. Objective world truth.
2. What an NPC knows, believes or misunderstands.
3. What the player character knows.
4. What the player as a human user has seen through the interface.

These are distinct information layers and must not be collapsed into one shared knowledge record.

### 3.1 Objective world truth

This is the actual state of the world, regardless of what any character knows.

It may include:

- Hidden identities.
- Secret motivations.
- Undiscovered locations.
- Unknown creature characteristics.
- Hidden faction relationships.
- Events that occurred outside the player's awareness.
- Abilities, weaknesses and properties not yet discovered.

Objective world truth should remain separate from the knowledge available to individual characters.

### 3.2 NPC knowledge and beliefs

An NPC should have their own knowledge and beliefs.

NPCs may:

- Know something because they witnessed it.
- Learn information from another character.
- Hear a rumour.
- Misunderstand an event.
- Believe something that is objectively false.
- Lack information that is available to the player character.
- Conceal information they know.

An NPC should not automatically know everything stored in the campaign's world records.

Their actions and dialogue should reflect their actual knowledge, beliefs, experiences and circumstances.

### 3.3 Player-character knowledge

The player character has their own knowledge record.

It should reflect what they have:

- Personally experienced.
- Observed.
- Been told.
- Discovered.
- Studied.
- Learned through instruction.
- Inferred from available evidence.

The player character should not automatically know hidden facts simply because those facts exist in objective world truth.

### 3.4 Player knowledge

The player as a human user may see information through the interface that the player character does not know.

For example, the player may see a codex entry indicating that an entity is unknown or only partially discovered. This does not mean the character possesses that same knowledge in the fictional world.

The interface must distinguish between information shown for game management and information genuinely known by the character.

### 3.5 Information boundaries

**Agreed direction**

The AI should not reveal hidden information simply because it exists in the underlying world record.

When generating dialogue, descriptions or narrative outcomes, it should use the knowledge available to the character or entity involved.

This also applies to the player-facing interface. Hidden information should not be exposed merely because the engine has access to it.

The distinction between objective truth, NPC knowledge, character knowledge and player-visible information is fundamental to preserving discovery, mystery and consistent role-playing.

## 4. Memory architecture

**Proposed layers**

- Campaign summary and current state.
- Per-entity records.
- Event history / chronicle.
- NPC and creature knowledge.
- Periodic memory consolidation.

These layers have different purposes and should complement one another.

### 4.1 Campaign summary and current state

The campaign summary provides a compact description of the current situation.

It should help the AI understand:

- The campaign's identity and setting.
- The player character's current circumstances.
- Major ongoing events.
- Important relationships and conflicts.
- Active quests and relevant objectives.
- Significant recent developments.

The summary should not replace the underlying entity records or historical event data.

It is a convenient overview, not the sole source of truth.

### 4.2 Per-entity records

Entity records retain information about individual NPCs, creatures, factions, locations, quests and other significant objects.

When an entity becomes relevant, the game should retrieve the appropriate record instead of relying on the AI to remember its details from previous conversations.

This is particularly important for recurring characters and persistent creatures whose identities, relationships or circumstances must remain consistent.

### 4.3 Event history and chronicle

The campaign should maintain an event history recording significant events.

This history provides continuity and helps explain why the current world state is what it is.

Events may include:

- Important conversations and agreements.
- Combat outcomes.
- NPC deaths or major changes in circumstances.
- Quest developments.
- Discoveries.
- Faction changes.
- Ownership changes.
- Significant world events.
- Important character decisions.

Not every player action needs to create a permanent chronicle entry. The system should distinguish routine actions from events with meaningful long-term consequences.

**Open:** Exact event schema, retention policy and criteria for determining which events become permanent chronicle entries.

### 4.4 NPC and creature knowledge

An entity's knowledge should be maintained separately from objective world truth.

For example, an NPC may have heard that a creature inhabits a particular forest without ever having encountered it. Another NPC may have studied the creature and know some of its characteristics.

The system should preserve the difference between:

- Direct experience.
- Information received from others.
- Rumours.
- Personal beliefs.
- Incorrect assumptions.
- Confirmed knowledge.

This allows NPCs to have incomplete or conflicting information without causing the underlying world state to become inconsistent.

### 4.5 Memory retrieval

**Proposed direction**

When a scene involves an NPC, creature or location, retrieve the relevant entity memory.

The AI should receive the information required for the current scene rather than the entire campaign database.

For example:

- A conversation with an established NPC should retrieve that NPC's identity, relationship with the player character, relevant history and current knowledge.
- An encounter with a known creature should retrieve its known characteristics and previous relevant encounters.
- Entering a previously visited location should retrieve its current state and relevant historical information.

The actual retrieval scope should depend on the scene.

The system may need related records when an entity's relationships or history are relevant. For example, an NPC's relationship with a faction may matter when discussing faction business.

**Open:** Exact retrieval rules, relevance scoring, context limits and handling of conflicting or outdated records.

### 4.6 Periodic memory consolidation

**Proposed direction**

Memory consolidation should periodically organise campaign information and update summaries.

Its purpose is to keep the AI's working context manageable while preserving important facts and continuity.

Consolidation should not silently discard significant history or turn uncertain information into objective truth.

In particular:

- Important events should remain recoverable through the chronicle.
- Entity records should retain relevant current information.
- NPC beliefs should not become objective facts.
- Rumours should not become confirmed discoveries without evidence.
- The campaign summary should reflect validated state changes.

**Open:** Consolidation triggers, frequency, validation process and the rules for retaining or archiving older information.

### 4.7 Codex updates and validated events

Codex updates should derive from validated events, not unsupported free-form AI summaries.

The AI may propose that the player character has discovered something, but the system should verify that the relevant event actually supports the proposed knowledge update.

For example, an AI-generated statement that the character has learned a creature's weakness should not automatically make that weakness a confirmed codex entry.

The event and the character's actual experience should support the update.

The same principle applies to Characterpedia entries, faction information and other persistent knowledge records.

## 5. Progressive discovery

**Proposed:** Use progressive knowledge states for entities such as creatures and NPCs.

One illustrative sequence is:

1. Rumoured
2. Encountered
3. Studied
4. Mastered

The exact states and their meaning remain open.

The central principle is that the player's codex should reflect what the character has actually discovered, not automatically reveal objective truth.

### 5.1 Rumoured

The character has heard information about the entity but has not necessarily encountered it.

The information may be incomplete, exaggerated, distorted or false.

Rumours should not automatically become confirmed facts.

### 5.2 Encountered

The character has directly encountered the entity or otherwise obtained meaningful first-hand experience.

An encounter may reveal some visible or observable characteristics without providing complete knowledge.

For example, encountering a creature does not automatically reveal its complete biology, vulnerabilities or behaviour.

### 5.3 Studied

The character has gathered additional knowledge through observation, investigation, research, conversation, experimentation or other relevant activity.

The level of detail available should depend on what the character actually studied.

Studying one characteristic should not automatically reveal every property of an entity.

### 5.4 Mastered

This is the highest state in the proposed sequence.

It represents extensive understanding or familiarity with the entity, depending on the type of entry.

For a creature, this might involve understanding its behaviour, characteristics and relevant capabilities.

For an NPC, it may represent extensive knowledge of their identity, history and behaviour, but it should not imply automatic knowledge of their private thoughts or every secret.

The precise meaning of Mastered may differ between entity categories.

### 5.5 Discovery requirements

**Open**

Exact discovery requirements and transitions remain undecided.

They may depend on the entity type and the information being discovered.

Potential evidence sources include:

- Direct observation.
- Encounters.
- Investigation.
- Research.
- Conversations.
- Tracking.
- Combat.
- Experiments.
- Documents or other discovered records.

The system should avoid granting complete knowledge from a single incidental event unless that event genuinely provides the necessary information.

### 5.6 Beastpedia and Characterpedia

**Agreed direction**

Preserve and expand the distinctive Beastpedia and Characterpedia concepts.

These should act as persistent knowledge collections rather than unrestricted databases that expose everything about the world.

**Beastpedia** records discoveries and knowledge about creatures.

Potential information includes:

- Known names and classifications.
- Appearance.
- Observed behaviour.
- Habitat and known locations.
- Known abilities.
- Known weaknesses.
- Relevant encounters.
- Research and study history.
- Discovery state.

**Characterpedia** records discoveries and knowledge about NPCs and other characters.

Potential information includes:

- Names and known identities.
- Appearance.
- Known background and history.
- Occupation or role.
- Known affiliations.
- Relationships.
- Relevant encounters.
- Information learned through conversation or investigation.
- Discovery state.

These are illustrative information categories, not a final mandatory schema.

Information should only appear as known when the character has actually obtained it. Unknown or undiscovered fields should not simply display objective world truth.

The system should also distinguish between what the character knows and information the player has seen through the interface.

## 6. Visual identity and artwork

**Proposed direction**

- Give significant entities stable IDs and canonical visual descriptions.
- Generate or source artwork progressively.
- Reuse an approved canonical appearance rather than regenerating a character's appearance at every encounter.
- Maintain an art bible, metadata and asset registry.
- Consider an approval workflow for canonical entity images.

### 6.1 Canonical visual identity

Significant recurring entities should have consistent visual identities.

An NPC, creature or location should not acquire a completely different appearance every time it appears unless a meaningful in-world change explains it.

A canonical visual description can preserve important characteristics such as:

- Physical appearance.
- Distinctive features.
- Clothing or equipment.
- Colours and materials.
- Proportions and general silhouette.
- Recognisable visual details.

The description should be connected to the entity's stable identifier.

### 6.2 Progressive artwork generation

**Proposed direction**

Artwork may be generated or sourced progressively as significant entities are introduced and become relevant.

This avoids requiring a complete visual catalogue before a campaign can begin.

Not every minor entity requires unique artwork. Visual effort should be focused on entities and locations whose appearance contributes meaningfully to the campaign.

### 6.3 Canonical asset reuse

Once an appearance has been approved as canonical, reuse it for later appearances.

Do not generate an entirely new appearance each time an established character or creature is encountered.

New artwork may represent a meaningful change in appearance, such as:

- Different clothing or equipment.
- Physical injuries or scars.
- Ageing.
- Transformation.
- A new form.
- A significant change in a location.

Such changes should not silently replace the established canonical appearance.

### 6.4 Art bible and asset registry

**Proposed direction**

Maintain an art bible and asset registry to support consistency.

The art bible should define shared visual conventions for the world, including relevant styles, materials, environments and other visual standards.

The asset registry should associate visual resources with their corresponding entity IDs and relevant metadata.

Potential metadata includes:

- Asset ID.
- Entity ID.
- Asset type.
- Description.
- Version or revision.
- Canonical or non-canonical status.
- Approval status.
- Relevant generation or source information.

The exact metadata schema remains open.

### 6.5 Approval workflow

**Proposed direction**

Consider an approval workflow for canonical entity images.

This would allow a generated or sourced image to be reviewed before being treated as the definitive representation of an important entity.

The workflow could distinguish between:

- Temporary or exploratory images.
- Candidate canonical images.
- Approved canonical images.
- Superseded visual assets.

The exact approval process, including whether approval is controlled by the game creator, player or another mechanism, remains open.

## 7. Open questions

The following implementation and design details remain unresolved:

- Exact event schema and chronicle retention.
- Memory consolidation triggers and validation.
- NPC schedules and world simulation cadence.
- What changes while the player is away.
- Discovery-state transitions and evidence requirements.
- Export/import format and migration strategy.
- Community contribution and asset approval workflows.
- Exact entity record schemas and relationships.
- How entity IDs are generated and maintained.
- How conflicting or outdated information is resolved.
- How the AI retrieves relevant records within context limits.
- How campaign summaries are updated from validated state changes.
- How knowledge is shared between NPCs and other entities.
- How rumours, false information and confirmed discoveries are represented.
- How the Beastpedia and Characterpedia differ across entity categories.
- Canonical visual asset versioning and replacement.
- Artwork storage, metadata and licensing.
- Which world developments should be simulated automatically and which should only occur through explicit events.

The underlying persistence direction is established: entities should retain relevant state and history, information layers must remain separate, and codex knowledge must reflect validated discoveries. The implementation details should be developed incrementally and tested without turning every world detail into unnecessary simulation overhead.