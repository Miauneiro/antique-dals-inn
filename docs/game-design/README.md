# DAL's Inn — Game Design Documentation

**Status:** Early design documentation  
**Version:** 0.1  
**Purpose:** Preserve current design decisions and provide a stable foundation for iterative development.

This documentation is intentionally incremental. It distinguishes confirmed decisions from proposals and unresolved questions. A proposal must not be treated as an agreed game rule until explicitly accepted.

## Status labels

- **Agreed** — explicitly accepted design decision.
- **Proposed** — a suggested direction that has not yet been confirmed.
- **Open** — unresolved question or design detail.
- **Deprecated** — replaced or rejected; retained only where useful for design history.

## Document map

| File | Subject |
|---|---|
| `01-core-design/design-principles.md` | Vision, design principles and foundational rules |
| `02-character-systems/character-development.md` | Attributes, physical training, skills, techniques and instructors |
| `03-power-systems/four-powers.md` | Magic, Aura, Spirit and Holy progression |
| `04-combat/combat-system.md` | Combat resolution, damage, armour, health, injuries and recovery |
| `05-world-and-campaign/world-and-campaign.md` | Persistent world, entities, campaign memory and discovery |
| `06-ai-and-engine/ai-and-game-engine.md` | AI Game Master / deterministic engine responsibilities |
| `CHANGELOG.md` | Design-document changes |

## Working rules

1. Preserve the distinction between agreed rules and proposals.
2. Do not silently resolve open questions.
3. When a rule changes, update every affected document and record the change.
4. Keep examples clearly labelled as illustrative; example numbers are not automatically balance decisions.
5. Prefer testable rules and simulations over prolonged theoretical refinement.
6. Keep game rules deterministic where possible. The AI may propose narrative outcomes and content, but the game engine validates mechanical changes.

## Current development approach

Design and documentation proceed incrementally. Once a system has enough definition to test, create small simulations and revise the rules based on their results. Implementation should follow validated specifications rather than treating every early proposal as final.
