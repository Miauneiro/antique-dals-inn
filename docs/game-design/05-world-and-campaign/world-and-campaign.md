# World and Campaign Systems

**Status:** Foundational direction with open implementation details  
**Version:** 0.1

## 1. Persistent world

**Agreed direction**

The world should persist beyond the immediate player interaction. NPCs, creatures, factions, quests and locations can react to events and retain relevant history.

The AI Game Master can propose narrative changes and entity updates, but the deterministic engine validates mechanical state changes.

## 2. Entity memory

Proposed entity categories:
- NPCs and characters
- Creatures
- Factions
- Locations
- Quests
- Items and significant objects

Use structured records with stable entity identifiers. A database such as IndexedDB or an equivalent structured persistence layer is preferable to treating every entity as an unrelated physical file. Export/import can still use a readable file-like structure.

## 3. Knowledge layers

Keep separate:
1. Objective world truth.
2. What an NPC knows, believes or misunderstands.
3. What the player character knows.
4. What the player as a human user has seen through the interface.

The AI should not reveal hidden information simply because it exists in the underlying world record.

## 4. Memory architecture

Proposed layers:
- Campaign summary and current state.
- Per-entity records.
- Event history / chronicle.
- NPC and creature knowledge.
- Periodic memory consolidation.

When a scene involves an NPC, creature or location, retrieve the relevant entity memory. Codex updates should derive from validated events, not unsupported free-form AI summaries.

## 5. Progressive discovery

**Proposed:** Use progressive knowledge states for entities such as creatures and NPCs. One illustrative sequence is:
- Rumoured
- Encountered
- Studied
- Mastered

The exact states and their meaning remain open. The central principle is that the player's codex should reflect what the character has actually discovered, not automatically reveal objective truth.

Preserve and expand the distinctive Beastpedia and Characterpedia concepts.

## 6. Visual identity and artwork

**Proposed direction**

- Give significant entities stable IDs and canonical visual descriptions.
- Generate or source artwork progressively.
- Reuse an approved canonical appearance rather than regenerating a character's appearance at every encounter.
- Maintain an art bible, metadata and asset registry.
- Consider an approval workflow for canonical entity images.

## 7. Open questions

- Exact event schema and chronicle retention.
- Memory consolidation triggers and validation.
- NPC schedules and world simulation cadence.
- What changes while the player is away.
- Discovery-state transitions and evidence requirements.
- Export/import format and migration strategy.
- Community contribution and asset approval workflows.
