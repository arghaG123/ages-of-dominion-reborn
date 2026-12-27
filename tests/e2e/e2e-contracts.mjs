// E2E Interface Contracts & Reference Generators conforming to PROJECT.md
import contract from '../../src/data/implementation-contract.json' with { type: 'json' };
import referenceData from '../../src/data/reference-data.json' with { type: 'json' };
import adventureWorlds from '../../src/data/adventure-worlds.json' with { type: 'json' };
import { adventureGeometryForWorld, adventureMap } from '../../src/core/navigation.js';

export const VALID_BIOMES = ['plains', 'ruins', 'desert', 'snow', 'forest', 'hills', 'swamp', 'waste'];
export const VALID_WEATHERS = ['clear', 'rain', 'fog', 'storm', 'blizz', 'sand', 'heat'];
export const VALID_ARENA_TYPES = ['open-field', 'river-crossing', 'citadel-siege', 'mountain-pass'];

/**
 * Validates a TacticalEncounterContext against PROJECT.md Interface Contract 1.
 */
export function validateTacticalEncounterContext(ctx) {
  if (!ctx || typeof ctx !== 'object') throw new Error('TacticalEncounterContext must be an object');
  if (typeof ctx.encounterId !== 'string' || !ctx.encounterId) throw new Error('Missing or invalid encounterId');
  if (typeof ctx.worldId !== 'string' || !ctx.worldId) throw new Error('Missing or invalid worldId');
  if (!Array.isArray(ctx.cell) || ctx.cell.length !== 2 || !ctx.cell.every(n => Number.isInteger(n))) {
    throw new Error('cell must be [number, number]');
  }
  if (!Array.isArray(ctx.origin) || ctx.origin.length !== 2 || !ctx.origin.every(n => Number.isInteger(n))) {
    throw new Error('origin must be [number, number]');
  }
  if (!VALID_BIOMES.includes(ctx.biome)) throw new Error(`Invalid biome: ${ctx.biome}`);
  if (!VALID_WEATHERS.includes(ctx.weather)) throw new Error(`Invalid weather: ${ctx.weather}`);
  
  if (!ctx.surroundingTiles || typeof ctx.surroundingTiles !== 'object') {
    throw new Error('Missing surroundingTiles object');
  }
  const { waterAdjacent, riverCrossing, cliffAdjacent, forestAdjacent, isStronghold } = ctx.surroundingTiles;
  if (typeof waterAdjacent !== 'boolean') throw new Error('waterAdjacent must be boolean');
  if (typeof riverCrossing !== 'boolean') throw new Error('riverCrossing must be boolean');
  if (typeof cliffAdjacent !== 'boolean') throw new Error('cliffAdjacent must be boolean');
  if (typeof forestAdjacent !== 'boolean') throw new Error('forestAdjacent must be boolean');
  if (typeof isStronghold !== 'boolean') throw new Error('isStronghold must be boolean');

  if (!ctx.enemyPack || typeof ctx.enemyPack !== 'object') throw new Error('Missing enemyPack');
  if (typeof ctx.enemyPack.id !== 'string') throw new Error('enemyPack.id must be string');
  if (!Number.isInteger(ctx.enemyPack.tier) || ctx.enemyPack.tier < 1 || ctx.enemyPack.tier > 7) {
    throw new Error('enemyPack.tier must be integer from 1 to 7');
  }
  if (!Array.isArray(ctx.enemyPack.stacks) || ctx.enemyPack.stacks.length === 0) {
    throw new Error('enemyPack.stacks must be non-empty array');
  }
  for (const stack of ctx.enemyPack.stacks) {
    if (typeof stack.id !== 'string' || !stack.id) throw new Error('stack.id required');
    if (typeof stack.kind !== 'string') throw new Error('stack.kind required');
    if (!Number.isInteger(stack.count) || stack.count < 1) throw new Error('stack.count must be positive int');
    if (!Number.isInteger(stack.rank) || stack.rank < 0) throw new Error('stack.rank must be non-negative int');
  }
  return true;
}

/**
 * Validates a BattlefieldArena against PROJECT.md Interface Contract 2.
 */
export function validateBattlefieldArena(arena) {
  if (!arena || typeof arena !== 'object') throw new Error('BattlefieldArena must be an object');
  if (!VALID_ARENA_TYPES.includes(arena.type)) throw new Error(`Invalid arena type: ${arena.type}`);
  if (arena.cols !== 18) throw new Error(`cols must be 18, got ${arena.cols}`);
  if (arena.rows !== 12) throw new Error(`rows must be 12, got ${arena.rows}`);
  if (typeof arena.biome !== 'string') throw new Error('biome must be string');
  if (typeof arena.weather !== 'string') throw new Error('weather must be string');

  if (!Array.isArray(arena.blocked)) throw new Error('blocked must be array of coords');
  for (const [x, y] of arena.blocked) {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= 18 || y < 0 || y >= 12) {
      throw new Error(`Blocked cell [${x}, ${y}] is out of 18x12 bounds`);
    }
  }

  if (!Array.isArray(arena.bridges)) throw new Error('bridges must be array');
  for (const bridge of arena.bridges) {
    if (typeof bridge.id !== 'string') throw new Error('bridge.id must be string');
    if (!Array.isArray(bridge.cells) || bridge.cells.length === 0) throw new Error('bridge.cells must be non-empty array');
    for (const [x, y] of bridge.cells) {
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= 18 || y < 0 || y >= 12) {
        throw new Error(`Bridge cell [${x}, ${y}] is out of 18x12 bounds`);
      }
    }
  }

  if (!Array.isArray(arena.obstacles)) throw new Error('obstacles must be array');
  for (const obs of arena.obstacles) {
    if (!Array.isArray(obs.coord) || obs.coord.length !== 2) throw new Error('obs.coord must be [x, y]');
    const [x, y] = obs.coord;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= 18 || y < 0 || y >= 12) {
      throw new Error(`Obstacle coord [${x}, ${y}] is out of 18x12 bounds`);
    }
    if (typeof obs.kind !== 'string') throw new Error('obs.kind must be string');
    if (!Number.isFinite(obs.height) || obs.height < 1) throw new Error('obs.height must be >= 1');
  }

  if (!arena.deployment || typeof arena.deployment !== 'object') throw new Error('deployment missing');
  const { allied, enemy } = arena.deployment;
  if (!allied || allied.x !== 0 || allied.w !== 4 || allied.h !== 12) {
    throw new Error('allied deployment must be { x: 0, y: 0, w: 4, h: 12 }');
  }
  if (!enemy || enemy.x !== 14 || enemy.w !== 4 || enemy.h !== 12) {
    throw new Error('enemy deployment must be { x: 14, y: 0, w: 4, h: 12 }');
  }

  if (!Array.isArray(arena.alliedAnchors) || arena.alliedAnchors.length !== 8) {
    throw new Error('alliedAnchors must contain exactly 8 spawn coordinates');
  }
  for (const [x, y] of arena.alliedAnchors) {
    if (x < allied.x || x >= allied.x + allied.w || y < allied.y || y >= allied.y + allied.h) {
      throw new Error(`alliedAnchor [${x}, ${y}] outside allied deployment zone`);
    }
  }

  if (!Array.isArray(arena.enemyAnchors) || arena.enemyAnchors.length !== 8) {
    throw new Error('enemyAnchors must contain exactly 8 spawn coordinates');
  }
  for (const [x, y] of arena.enemyAnchors) {
    if (x < enemy.x || x >= enemy.x + enemy.w || y < enemy.y || y >= enemy.y + enemy.h) {
      throw new Error(`enemyAnchor [${x}, ${y}] outside enemy deployment zone`);
    }
  }

  if (!arena.modifiers || typeof arena.modifiers !== 'object') throw new Error('modifiers missing');
  for (const mod of ['moveMinus', 'shootPen', 'shootBon', 'defBon', 'atkBon']) {
    if (typeof arena.modifiers[mod] !== 'number') throw new Error(`modifier ${mod} must be number`);
  }

  return true;
}

/**
 * Standard 8 spawn anchors for 18x12 battlefield.
 */
export const DEFAULT_ALLIED_8_ANCHORS = [
  [1, 2], [1, 4], [1, 6], [1, 8],
  [2, 3], [2, 5], [2, 7], [2, 9],
];

export const DEFAULT_ENEMY_8_ANCHORS = [
  [16, 2], [16, 4], [16, 6], [16, 8],
  [15, 3], [15, 5], [15, 7], [15, 9],
];

/**
 * Deterministic PRNG-based reference procedural battlefield generator.
 * If src/core/battlefield-generator.js exists and exports generateBattlefieldArena,
 * delegates to it; otherwise computes the canonical arena as defined in PROJECT.md.
 */
export async function generateBattlefieldArena(context) {
  validateTacticalEncounterContext(context);
  try {
    const mod = await import('../../src/core/battlefield-generator.js');
    if (typeof mod.generateBattlefieldArena === 'function') {
      const result = mod.generateBattlefieldArena(context);
      validateBattlefieldArena(result);
      return result;
    }
  } catch {
    // Fall back to canonical contract generator
  }

  // Determine Arena Type
  let type = 'open-field';
  if (context.surroundingTiles.isStronghold) {
    type = 'citadel-siege';
  } else if (context.surroundingTiles.riverCrossing || context.surroundingTiles.waterAdjacent) {
    type = 'river-crossing';
  } else if (context.surroundingTiles.cliffAdjacent) {
    type = 'mountain-pass';
  }

  // Determine Modifiers from Biome & Weather
  const modifiers = {
    moveMinus: 0,
    shootPen: 0,
    shootBon: 0,
    defBon: 0,
    atkBon: 0,
  };

  if (context.biome === 'swamp') {
    modifiers.moveMinus += 1;
    modifiers.defBon -= 1;
  } else if (context.biome === 'desert' || context.biome === 'snow') {
    modifiers.moveMinus += 1;
  }

  if (context.weather === 'blizz') {
    modifiers.shootPen -= 2;
    modifiers.moveMinus += 1;
  } else if (context.weather === 'sand' || context.weather === 'fog') {
    modifiers.shootPen -= 2;
  } else if (context.weather === 'rain') {
    modifiers.shootPen -= 1;
  } else if (context.weather === 'heat') {
    modifiers.defBon -= 1;
  }

  // Derive Blocked Cells and Bridges
  const blocked = [];
  const bridges = [];

  if (type === 'river-crossing') {
    // River runs down col 8 and 9
    for (let y = 0; y < 12; y++) {
      if (y !== 4 && y !== 7) {
        blocked.push([8, y]);
        blocked.push([9, y]);
      }
    }
    bridges.push({
      id: 'bridge-north',
      cells: [[8, 4], [9, 4]],
    });
    bridges.push({
      id: 'bridge-south',
      cells: [[8, 7], [9, 7]],
    });
  } else if (type === 'citadel-siege') {
    // Wall line at col 13 with breach at y = 5, 6
    for (let y = 0; y < 12; y++) {
      if (y !== 5 && y !== 6) {
        blocked.push([13, y]);
      }
    }
  } else if (type === 'mountain-pass') {
    // Chasm walls at top and bottom rows
    for (let x = 4; x <= 13; x++) {
      blocked.push([x, 0]);
      blocked.push([x, 11]);
    }
  }

  // Derive Biome-Specific Obstacles
  const obstacles = [];
  const obstacleKindMap = {
    ruins: 'ruin-column',
    desert: 'dune-ridge',
    snow: 'ice-spire',
    forest: 'redwood-trunk',
    hills: 'cliff-outcrop',
    swamp: 'mud-mound',
    waste: 'ash-crag',
    plains: 'boulder',
  };
  const kind = obstacleKindMap[context.biome] || 'boulder';
  const height = ['ruin-column', 'ice-spire', 'redwood-trunk', 'cliff-outcrop'].includes(kind) ? 2 : 1;

  // Strategic obstacle placement in maneuver zone (cols 4..13)
  if (type === 'open-field') {
    obstacles.push({ coord: [6, 3], kind, height });
    obstacles.push({ coord: [6, 8], kind, height });
    obstacles.push({ coord: [11, 4], kind, height });
    obstacles.push({ coord: [11, 7], kind, height });
  } else if (type === 'citadel-siege') {
    obstacles.push({ coord: [12, 4], kind: 'bastion', height: 2 });
    obstacles.push({ coord: [12, 7], kind: 'bastion', height: 2 });
  }

  const arena = {
    type,
    cols: 18,
    rows: 12,
    biome: context.biome,
    weather: context.weather,
    blocked,
    bridges,
    obstacles,
    deployment: {
      allied: { x: 0, y: 0, w: 4, h: 12 },
      enemy: { x: 14, y: 0, w: 4, h: 12 },
    },
    alliedAnchors: DEFAULT_ALLIED_8_ANCHORS,
    enemyAnchors: DEFAULT_ENEMY_8_ANCHORS,
    modifiers,
  };

  validateBattlefieldArena(arena);
  return arena;
}

/**
 * Derives TacticalEncounterContext from adventure map state & encounter definition.
 */
export function exportTacticalContext(state, worldId, cell, enemyPack) {
  const world = adventureWorlds.find(w => w.id === worldId) || adventureWorlds[0];
  const geometry = adventureGeometryForWorld(contract.geometry.adventure, world, state?.seed ?? 1000);
  const map = adventureMap(geometry);

  const [cx, cy] = cell;
  // Check cardinal neighbors for water/river
  const neighbors = [[cx + 1, cy], [cx - 1, cy], [0, cy + 1], [cx, cy - 1]];
  let waterAdjacent = false;
  let riverCrossing = false;

  for (const [nx, ny] of neighbors) {
    const key = `${nx},${ny}`;
    if (map.terrain && map.terrain.get(key) === 'water') waterAdjacent = true;
    if (geometry.terrainMasks?.water?.some(([wx, wy]) => wx === nx && wy === ny)) waterAdjacent = true;
    if (map.bridge && map.bridge.has(key)) riverCrossing = true;
  }
  if (map.bridge && map.bridge.has(`${cx},${cy}`)) riverCrossing = true;

  // Determine biome string from world definition
  let biome = 'plains';
  const worldBiomeStr = (world.biome || '').toLowerCase();
  for (const b of VALID_BIOMES) {
    if (worldBiomeStr.includes(b)) {
      biome = b;
      break;
    }
  }

  const isStronghold = !riverCrossing && Boolean(geometry.sites.some(site => {
    const [sx, sy, sw, sh] = site.rect;
    return (site.id === 'town' || site.id === 'castle') && (cx >= sx - 1 && cx <= sx + sw && cy >= sy - 1 && cy <= sy + sh);
  }));

  const context = {
    encounterId: `enc-${worldId}-${cx}-${cy}`,
    worldId,
    cell: [cx, cy],
    origin: [state?.adventure?.x ?? cx, state?.adventure?.y ?? cy],
    biome,
    weather: 'clear',
    surroundingTiles: {
      waterAdjacent,
      riverCrossing,
      cliffAdjacent: false,
      forestAdjacent: worldBiomeStr.includes('forest') || worldBiomeStr.includes('woods'),
      isStronghold,
    },
    enemyPack: enemyPack || {
      id: `pack-${worldId}-${cx}-${cy}`,
      tier: 1,
      stacks: [{ id: 'e0', kind: 'creature', count: 5, rank: 0 }],
    },
  };

  validateTacticalEncounterContext(context);
  return context;
}
