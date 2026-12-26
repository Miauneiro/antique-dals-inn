# DAL's Inn — Game Design Documentation

**Status:** Early design documentation  
**Version:** 0.9  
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
| `02-character-systems/character-development.md` | Attributes, physical training, character XP and levels, skills, talents, techniques and instructors |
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

## Version 0.3 notes

This revision expands the character-development documentation to include Character XP, character levels, level-up rewards and the proposed talent system. It also consolidates the agreed distinctions between attributes, skills, techniques, talents, physical development and supernatural cultivation.

Instructor progression has been expanded with discipline-specific teaching ranks and proposed teaching ceilings.

The four power systems and combat documentation have also been consolidated to reflect the latest design discussions.

Numerical progression values, talent effects, instructor teaching ceilings and combat calculations remain subject to testing. Proposals and unresolved details must remain explicitly labelled.

## Code

| Path | Purpose |
|---|---|
| `engine/combat.js` | Deterministic combat rules. No DOM, no AI. |
| `engine/health.js` | HP, locations, injuries, bleeding and death. |
| `engine/bestiary.js` | Enemy templates with common, veteran and elite ranks. The AI picks one; the engine builds the enemy. |
| `engine/threat.js` | Simulates a fight 200× and classifies it: trivial, fair, dangerous, deadly. |
| `engine/growth.js` | Weapon skill and attributes grow from non-trivial fights; level-up HP. |
| `sims/growth.test.js` | Threat and growth tests: `node sims/growth.test.js` |
| `sims/growth-sim.js` | Campaign pacing simulation: `node sims/growth-sim.js` |
| `engine/bridge.js` | Connects the engine to a campaign: fights, injuries, dying, recovery, text for the AI. |
| `sims/bridge.test.js` | Bridge tests: `node sims/bridge.test.js` |
| `sims/e2e_browser.py` | Plays the real app in Chromium with the AI mocked: `python sims/e2e_browser.py . 8800 story knight` |
| `engine/modes.js` | Story and Realistic presets. Browser load order: combat, health, modes, bestiary, threat, growth, bridge. |
| `sims/modes.test.js` | Mode tests: `node sims/modes.test.js` |
| `sims/combat.test.js` | Combat rule tests: `node sims/combat.test.js` |
| `sims/health.test.js` | Health rule tests: `node sims/health.test.js` |
| `sims/combat-sim.js` | Duel simulation: `node sims/combat-sim.js` |

## Current development approach

Design and documentation proceed incrementally. Once a system has enough definition to test, create small simulations and revise the rules based on their results. Implementation should follow validated specifications rather than treating every early proposal as final.