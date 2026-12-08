# Project: Ages of Dominion Reborn — Tactical Battle & Adventure Map Overhaul

## Architecture
- **Engine Core vs Client Separation**: Strict decoupling between deterministic simulation logic (`src/core/`) and presentation/rendering (`src/client/`).
- **Adventure Map Architecture**: Procedurally generated 12 regional worlds (`src/data/adventure-worlds.json`) rendered via SVG layered atop high-resolution backgrounds (`#terrain`), with depth sorting, foot centroid anchors, and elliptical contact shadows.
- **Dynamic Battlefield Generation**: Pure deterministic generator (`src/core/battlefield-generator.js`) procedurally constructing vast 18×12 battlefields with biome-specific obstacles, elevation, and bounds based on adventure map tile context (`TacticalEncounterContext`).
- **Tactical Combat Engine**: Decoupled battle simulation (`src/core/battle.js`) fielding up to 8v8 battalions (16 active total) with active `TERRAIN` and `WEATHER` modifiers.
- **Multi-Age System**: Cohesive scaling and visual representation across 8 game ages (Stone to Future) and 4 kit eras (ancient, medieval, powder, mech).

---

## Feature Inventory

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Vast 18×12 Battlefield Grid | Expand tactical grid from prototype 7×10 to standard 18×12 (216 cells) | M3 | R1 Survey |
| 2 | 8v8 Battalion Army Scale | Field up to 8 friendly and 8 enemy battalions (16 total), removing the 3v3 stack cap | M3 | R1 Survey |
| 3 | Procedural Biome Obstacles | Derive natural obstacles (columns, dunes, ice spires, redwood logs, cliffs) forming maneuver lanes | M3 | R1 Survey |
| 4 | Contextual River Crossings | Rivers and bridges appear in combat ONLY when adjacent to actual water tiles on adventure map | M3 | R1 Survey |
| 5 | Citadel Stone Wall Siege Arena | Specialized fortress siege battlefield for town/castle defense encounters | M3 | R1 Survey |
| 6 | Active Environmental Modifiers | Connect TERRAIN and WEATHER stat modifiers from reference-data.json to damage, range, and speed | M3 | R1 Survey |
| 7 | Low-Profile Dark-Obsidian HUD | Minimalist tactical HUD (<10% viewport) with zero top resource bar (U01 compliance) | M4 | R1 Survey |
| 8 | Floating 8-Spell Grimoire | Compact floating spellbook modal (<20% screen) for hero combat magic | M4 | R1 Survey |
| 9 | Combat Motion & Targeting Feedback | Directional melee approach arrows, ranged parabolic arcs, flyer arcs, 3×3 AoE reticles | M4 | R1 Survey |
| 10 | Regiment Formation Visuals | Multi-figure battalion rendering (knights, archers, cannons, tanks) with count badges | M4 | R1 Survey |
| 11 | Post-Battle Settlement Modal | 8-battalion victory settlement with First Aid II recovery and casualty breakdowns | M4 | R1 Survey |
| 12 | Adventure Mine/Quarry/Pit Purge | Remove all legacy mine, quarry, and pit definitions across all 12 worlds | M1 | R2 Survey |
| 13 | Thematic Open Resource Caches | Introduce Timber, Ore, Crystal (geode basins), Gold (ruins/hoards), and Provisions caches | M1 | R2 Survey |
| 14 | Civil & Arcane Structure Hierarchy | Introduce multi-tier settlements (Capitals, Towns), Mage Towers, Watchtowers, Shrines, Witch Huts | M1 | R2 Survey |
| 15 | Graduated Natural Enemy Tiers | Level 1 (Swarms) to Level 7 (Apex Dragons) hostile neutral stacks guarding high-tier rewards | M1 | R2 Survey |
| 16 | Save Migration for Adventure Anchors | Automatic key migration for legacy guard anchors to maintain save compatibility | M1 | R2 Survey |
| 17 | Adventure Tile Context Export | Function exporting biome, elevation, water adjacency, forest density for tactical combat | M1 | R2 Survey |
| 18 | Desktop Mouse Wheel Zoom | Smooth exponential mouse wheel zooming on desktop adventure map | M2 | R2 Survey |
| 19 | 60fps Decoupled Camera Panning | Decouple pan/drag inputs from synchronous DOM rebuilds via requestAnimationFrame loop | M2 | R2 Survey |
| 20 | Smooth Camera Tracking & Lerp | Smooth interpolation for hero following and point-of-interest centering | M2 | R2 Survey |
| 21 | Biome-Harmonized Hero Mounts | Dynamic hero mounts suited to terrain (Warhorse, Camel, Stag, Swamp Beast, Sea-Steed) | M2 | R2 Survey |
| 22 | Waypoint & Movement Pathing Visuals | High-contrast dashed paths with turn-budget threshold indications | M2 | R2 Survey |
| 23 | Semi-Realistic Graphic Asset Pipeline | Generate and integrate graphic assets matching the mock aesthetics | M5 | R3 Survey |
| 24 | Entity Size Ladder & Spatial Depth | Strict sizing ladder (Town 150, Site 86, Hero 66, Cache 40) with foot grounding and Y-sorting | M5 | R3 Survey |
| 25 | Multi-Age System Synchronization | Synchronize buildings, units, and structures across all 8 ages and 4 kit eras | M5 | R3 Survey |
| 26 | Comprehensive E2E Testing Suite | Requirements-driven opaque-box test suite across Tiers 1–4 (>100 test cases) | E2E Track | Project Req |
| 27 | Adversarial Coverage Hardening | White-box adversarial testing (Tier 5) closing all edge-case regressions | M6 | Project Req |

---

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Adventure Map Structural Redesign & Entity Overhaul | Mine/quarry/pit removal, open caches, civil/arcane structures, L1–L7 enemies, save migration, tactical context export | none | DONE |
| M2 | Adventure Map Controls, Camera & Presentation | Mouse wheel zoom, 60fps pan rAF loop, smooth tracking, entity presentation, mount harmonization | M1 | DONE |
| M3 | Dynamic Procedural Battlefield Generation & Combat Engine | 18×12 grid, 8v8 battalions, procedural biome obstacles/bounds, river adjacency check, Citadel siege, active env modifiers | M1 | DONE |
| M4 | Tactical Battle Presentation & Combat Controls | 18×12 arena rendering, regiment visuals, low-profile obsidian HUD, floating Grimoire, trajectory feedback, victory settlement | M3 | DONE |
| M5 | Graphic Assets Creation & Multi-Age Synchronization | Asset generation, size ladder grounding, 8-age/4-era synchronization, lossless WebP bundling | M1, M3 | DONE |
| M6 | Final Milestone: Pass 100% E2E Tests & Adversarial Hardening | Phase 1: Pass 100% E2E test suite (Tiers 1–4). Phase 2: Tier 5 adversarial hardening | M1–M5, TEST_READY.md | DONE |

---

## Interface Contracts

### 1. Adventure Map to Tactical Combat: `TacticalEncounterContext`
```typescript
interface TacticalEncounterContext {
  encounterId: string;
  worldId: string;
  cell: [number, number];          // Adventure map [x, y]
  origin: [number, number];        // Player approach direction
  biome: 'plains' | 'ruins' | 'desert' | 'snow' | 'forest' | 'hills' | 'swamp' | 'waste';
  weather: 'clear' | 'rain' | 'fog' | 'storm' | 'blizz' | 'sand' | 'heat';
  surroundingTiles: {
    waterAdjacent: boolean;        // True if any cardinal neighbor is water
    riverCrossing: boolean;        // True if encounter is at a bridge/ford
    cliffAdjacent: boolean;        // True if adjacent to cliff / mountain pass
    forestAdjacent: boolean;       // True if in or next to dense forest
    isStronghold: boolean;         // True if encounter is at town / fortress gate
  };
  enemyPack: {
    id: string;
    tier: number;                  // 1 to 7
    stacks: Array<{ id: string; kind: string; count: number; rank: number }>;
  };
}
```

### 2. Battlefield Generator Output: `BattlefieldArena`
```typescript
interface BattlefieldArena {
  type: 'open-field' | 'river-crossing' | 'citadel-siege' | 'mountain-pass';
  cols: 18;
  rows: 12;
  biome: string;
  weather: string;
  blocked: Array<[number, number]>;          // Water / chasm cells
  bridges: Array<{ id: string; cells: Array<[number, number]> }>;
  obstacles: Array<{
    coord: [number, number];
    kind: string;                            // e.g., 'ruin-column', 'dune-ridge', 'ice-spire', 'redwood-trunk'
    height: number;                          // Blocks line of sight if > 1
  }>;
  deployment: {
    allied: { x: number; y: number; w: number; h: number }; // cols 0..3
    enemy: { x: number; y: number; w: number; h: number };  // cols 14..17
  };
  alliedAnchors: Array<[number, number]>;   // 8 standardized spawn coordinates
  enemyAnchors: Array<[number, number]>;    // 8 standardized spawn coordinates
  modifiers: {
    moveMinus: number;
    shootPen: number;
    shootBon: number;
    defBon: number;
    atkBon: number;
  };
}
```

---

## Code Layout

- `src/core/`:
  - `battlefield-generator.js` (NEW): Procedural 18×12 arena generation from `TacticalEncounterContext`.
  - `battle.js`: Decoupled dynamic combat state simulation (8v8 battalions, dynamic dimensions, active env modifiers).
  - `campaign.js`: Adventure state, save migration, and `getAdventureEncounterContext`.
  - `navigation.js`: Adventure layout generator, purged of legacy mines.
- `src/data/`:
  - `adventure-worlds.json`: 12 regional worlds with open caches and civil/arcane structures.
  - `adventure-regions.json`: Updated objectives without guard-mine references.
  - `reference-data.json`: Reference constants (8 ages, terrain/weather modifiers).
  - `age-buildings.json`: 80 building variants across 8 ages.
- `src/client/`:
  - `adventure-presentation.js`: Adventure entity rendering, size ladder, foot anchors, contact shadows.
  - `projection.js`: 2.5D isometric projection matrix.
  - `tactical-ui.js`: Dark-obsidian low-profile HUD, floating 8-spell Grimoire, post-battle modal.
  - `main.js`: Main rendering coordinator, mouse wheel zoom, 60fps decoupled camera rAF loop.
- `tests/`:
  - Existing regression tests (357 passing baseline).
  - New modular unit tests for arena generation, mine migration, and 8v8 combat.
  - E2E testing suite in `tests/e2e/`.
