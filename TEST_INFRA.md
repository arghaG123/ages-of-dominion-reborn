# E2E Test Infrastructure Specification

## 1. Overview & Purpose
This document specifies the requirements-driven, opaque-box End-to-End (E2E) testing infrastructure for **Ages of Dominion Reborn**, targeting:
- **R1: Tactical Battle Scenarios & Dynamic Battlefield Generation** (Features 1–6, 7–11)
- **R2: Adventure Map & Structural Redesign** (Features 12–17, 18–22)
- **R3: Multi-Age System Synchronization & Asset Cohesion** (Features 23–25)

The test suite acts as an authoritative, opaque-box contract verifier for both current capabilities and new milestone deliverables, enforcing pure interface-level validation through public APIs and data schemas without coupling to internal implementation hacks.

---

## 2. Test Execution & Runner Details
- **Test Runner**: Node.js Native Test Runner (`node:test`)
- **Assertion Library**: Native Strict Assertions (`node:assert/strict`)
- **Module System**: ECMAScript Modules (ESM, Node 24+)
- **Zero External Test Dependencies**: Fully self-contained, no Jest/Mocha overhead, fast and deterministic execution.
- **Execution Command**:
  ```bash
  node --test tests/e2e/*.test.mjs
  ```
- **Single Test Suite Execution**:
  ```bash
  node --test tests/e2e/tactical-combat-e2e.test.mjs
  node --test tests/e2e/adventure-map-e2e.test.mjs
  node --test tests/e2e/multi-age-sync-e2e.test.mjs
  node --test tests/e2e/cross-feature-e2e.test.mjs
  node --test tests/e2e/user-journeys-e2e.test.mjs
  ```

---

## 3. 4-Tier Test Architecture

```
+-------------------------------------------------------------------------------+
|                        TIER 4: REAL-WORLD SCENARIOS                           |
|       End-to-End User Journeys (Adventure -> Combat -> Loot -> Progression)   |
+-------------------------------------------------------------------------------+
                                        ^
+-------------------------------------------------------------------------------+
|                    TIER 3: CROSS-FEATURE INTERACTIONS                         |
|   Pairwise Combinations: Terrain x Weather x 8v8 x Mounts x Caches x Sieges   |
+-------------------------------------------------------------------------------+
                                        ^
+-------------------------------------------------------------------------------+
|                   TIER 2: BOUNDARY & CORNER CASES                             |
| Extreme Coordinates, Max Armies (8v8), Empty Inputs, Extreme Modifier Stacking |
+-------------------------------------------------------------------------------+
                                        ^
+-------------------------------------------------------------------------------+
|                     TIER 1: FEATURE COVERAGE                                  |
| Isolated Verification (>= 5 Test Cases Per Feature) for R1, R2, and R3        |
+-------------------------------------------------------------------------------+
```

### Tier 1: Feature Coverage (>=5 test cases per feature)
Verifies each feature independently in an isolated opaque-box environment.
- **Feature 1: Vast 18×12 Battlefield Grid** (Dimensions, cell index bounds 0..17 / 0..11, 216 total cells, cell coordinates, bounds validation).
- **Feature 2: 8v8 Battalion Army Scale** (Fielding 8 player stacks, fielding 8 enemy stacks, 16 total active units, initiative queue sorting with 16 units, stack cap lifting).
- **Feature 3: Procedural Biome Obstacles** (Ruin columns, sand dunes, ice spires, redwood logs, cliffs with line-of-sight height properties).
- **Feature 4: Contextual River Crossings** (Water adjacency trigger, bridge traversability, water blockage, non-water arena river omission, multi-bridge layout).
- **Feature 5: Citadel Stone Wall Siege Arena** (Citadel walls layout, gatehouse chokepoint bottleneck, defender elevated bastions, siege deployment zones, breach mechanics).
- **Feature 6: Active Environmental Modifiers** (TERRAIN move/def modifiers, WEATHER range/accuracy penalties, blizzard/fog visibility, desert heat, combined stacking).
- **Feature 12: Adventure Mine/Quarry/Pit Purge** (Zero mine/quarry/pit anchors across all 12 worlds, no mine objectives in regions, no mine sprite registrations, clean world geometry, error on legacy mine query).
- **Feature 13: Thematic Open Resource Caches** (Timber, Ore, Crystal geode basins, Gold hoards/ruins, Provisions cache recovery).
- **Feature 14: Civil & Arcane Structure Hierarchy** (Capitals vs Towns tier differentiation, Mage Towers spell learning, Watchtowers map reveal, Shrines blessing/buff, Witch Huts skill bonus).
- **Feature 15: Graduated Natural Enemy Tiers** (Level 1 Swarms to Level 7 Apex Dragons, loot scaling, stat progression, guard anchor association, agro/encounter initiation).
- **Feature 16: Save Migration for Adventure Anchors** (Legacy guard-mine key migration, preserve resolved state, version bump to v4, backward compatibility with v1-v3 saves, validation of migrated state).
- **Feature 17: Adventure Tile Context Export** (`TacticalEncounterContext` export contract, biome detection, water adjacency computation, cliff/forest detection, enemy pack extraction).

### Tier 2: Boundary & Corner Cases (>=5 test cases per domain)
Stress-tests boundary conditions, extreme configurations, and invalid inputs:
- Tactical:
  - Empty army or 0 count stacks rejected cleanly.
  - Out-of-bounds coordinates (negative, >17, >11, floating point).
  - Max 8v8 army limits (exactly 8v8 accepted, attempt 9th stack rejected).
  - Max obstacles crowding battlefield (extreme obstacle density while preserving path connectivity between deployment zones).
  - Extreme environmental penalties (stacking worst-case terrain + weather without negative speeds or NaN/division by zero).
- Adventure Map:
  - Zero movement points boundary.
  - Off-grid navigation attempts (outside cols/rows).
  - Empty world / nonexistent world ID lookup.
  - Max inventory resource cache overflow.
  - Edge-of-map water/border interaction.

### Tier 3: Cross-Feature Interactions (Pairwise combinations)
Validates interactions between disparate game mechanics:
- Swamp Biome + Blizzard Weather + 8v8 Army
- River Crossing + 8v8 Army Bottleneck
- Desert Biome + Sandstorm + Dune Obstacles
- Citadel Siege + Rain + 8v8 Army
- Camel Mount + Desert Navigation + Oasis Cache
- Forest Biome + Redwood Obstacles + Fog Weather
- Snow Mountain Pass + Freezing Wind + Ice Spires

### Tier 4: Real-World Scenarios (End-to-End User Journeys)
Simulates complete multi-step player sessions:
- **Journey 1: Full Adventure-to-Combat lifecycle**: Spawn in Grasslands -> Navigate past open Timber cache -> Collect cache -> Engage L4 enemy guard near river -> Export `TacticalEncounterContext` -> Procedurally generate 18×12 river-crossing battlefield -> Deploy 8v8 army -> Execute combat moves across bridge -> Victory -> First Aid II recovery and settlement.
- **Journey 2: Desert Expedition & Oasis Siege**: Mount Camel -> Traverse Desert dunes -> Discover and loot Crystal Geode cache -> Approach Citadel fortress -> Generate citadel-siege battlefield -> Engage 8-stack garrison -> Wall siege tactics -> Win fortress -> Capture settlement.
- **Journey 3: Arctic Frost Peak & Mage Tower Ascension**: Mount Stag -> Journey across Snow world -> Visit Mage Tower for arcane spell learning -> Encounter L7 Apex Dragon guard in blizzard -> Generate 18×12 snow arena with ice spires -> Cast combat spells -> Tactical victory -> Claim hoarded gold.
- **Journey 4: Multi-Age World Migration & Save Roundtrip**: Start in Age 0 Stone -> Progress through Ages -> Encounter save migration from legacy v3 to v4 with purged mines -> Verify all caches and structures preserved -> Load migrated save into tactical combat -> Complete combat with era-appropriate battalion units.

---

## 4. Test Suite File Mapping

| Test File | Primary Scope | Tiers Covered |
|-----------|---------------|---------------|
| `tests/e2e/tactical-combat-e2e.test.mjs` | Features 1–6 (18×12 Grid, 8v8 Army, Obstacles, Rivers, Citadel Siege, Modifiers) | Tiers 1 & 2 |
| `tests/e2e/adventure-map-e2e.test.mjs` | Features 12–17 (Mine Purge, Caches, Structures, Enemy Tiers, Save Migration, Context Export) | Tiers 1 & 2 |
| `tests/e2e/multi-age-sync-e2e.test.mjs` | Features 21, 24, 25 (Mount Harmonization, Entity Size Ladder, 8-Age Synchronization) | Tiers 1 & 2 |
| `tests/e2e/cross-feature-e2e.test.mjs` | Pairwise Cross-Feature Interactions | Tier 3 |
| `tests/e2e/user-journeys-e2e.test.mjs` | Complete End-to-End User Journeys (Journeys 1–4) | Tier 4 |

---

## 5. Verification Commands
- Run all E2E tests:
  ```bash
  node --test tests/e2e/*.test.mjs
  ```
- Run with verbose reporter:
  ```bash
  node --test --test-reporter spec tests/e2e/*.test.mjs
  ```
- Run specific suite:
  ```bash
  node --test tests/e2e/tactical-combat-e2e.test.mjs
  ```
