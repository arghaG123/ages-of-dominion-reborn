// Pure deterministic procedural 18x12 battlefield generator (zero DOM dependencies).
import contract from '../data/implementation-contract.json' with { type: 'json' };
import adventureWorlds from '../data/adventure-worlds.json' with { type: 'json' };
import { adventureGeometryForWorld, adventureMap } from './navigation.js';

export const VALID_BIOMES = ['plains', 'ruins', 'desert', 'snow', 'forest', 'hills', 'swamp', 'waste'];
export const VALID_WEATHERS = ['clear', 'rain', 'fog', 'storm', 'blizz', 'sand', 'heat'];
export const VALID_ARENA_TYPES = ['open-field', 'river-crossing', 'citadel-siege', 'mountain-pass'];

export const DEFAULT_ALLIED_8_ANCHORS = [
  [0, 1], [0, 2], [0, 4], [0, 5],
  [0, 6], [0, 7], [0, 9], [0, 10],
];

export const DEFAULT_ENEMY_8_ANCHORS = [
  [16, 2], [16, 4], [16, 6], [16, 8],
  [15, 3], [15, 5], [15, 7], [15, 9],
];

const BIOME_OBSTACLE_SPECS = {
  ruins: { kind: 'ruin-column', height: 2 },
  desert: { kind: 'dune-ridge', height: 1 },
  snow: { kind: 'ice-spire', height: 2 },
  forest: { kind: 'redwood-trunk', height: 2 },
  hills: { kind: 'cliff-boulder', height: 2 },
  swamp: { kind: 'cypress-root', height: 1 },
  waste: { kind: 'basalt-pillar', height: 2 },
  plains: { kind: 'field-boulder', height: 1 },
};

const STEPS_8 = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return (hash >>> 0) || 1;
}

function makeRng(seedText) {
  let state = hashSeed(seedText);
  return {
    next() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    },
    nextInt(max) {
      if (max <= 1) return 0;
      return Math.floor(this.next() * max);
    },
  };
}

function cellKey(x, y) {
  return `${x},${y}`;
}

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
  if (typeof arena.biome !== 'string' || !VALID_BIOMES.includes(arena.biome)) throw new Error('biome must be valid biome string');
  if (typeof arena.weather !== 'string' || !VALID_WEATHERS.includes(arena.weather)) throw new Error('weather must be valid weather string');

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
  if (!allied || allied.x !== 0 || allied.y !== 0 || allied.w !== 4 || allied.h !== 12) {
    throw new Error('allied deployment must be { x: 0, y: 0, w: 4, h: 12 }');
  }
  if (!enemy || enemy.x !== 14 || enemy.y !== 0 || enemy.w !== 4 || enemy.h !== 12) {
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
 * Verifies 8-way non-corner-cutting ground reachability from every allied anchor
 * to every enemy anchor across an 18x12 arena.
 */
function anchorsConnected(cols, rows, impassableSet, alliedAnchors, enemyAnchors) {
  const start = alliedAnchors[0];
  if (!start || impassableSet.has(cellKey(start[0], start[1]))) return false;

  const visited = new Set([cellKey(start[0], start[1])]);
  const queue = [start];
  const passable = (x, y) => x >= 0 && x < cols && y >= 0 && y < rows && !impassableSet.has(cellKey(x, y));

  while (queue.length > 0) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of STEPS_8) {
      const nx = x + dx;
      const ny = y + dy;
      if (!passable(nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (!passable(x + dx, y) || !passable(x, y + dy))) continue;
      const k = cellKey(nx, ny);
      if (visited.has(k)) continue;
      visited.add(k);
      queue.push([nx, ny]);
    }
  }

  for (const [ax, ay] of alliedAnchors) {
    if (!visited.has(cellKey(ax, ay))) return false;
  }
  for (const [ex, ey] of enemyAnchors) {
    if (!visited.has(cellKey(ex, ey))) return false;
  }
  return true;
}

function computeEnvironmentalModifiers(biome, weather) {
  let moveMinus = 0;
  let biomeShootPen = 0;
  let weatherShootPen = 0;
  let shootBon = 0;
  let defBon = 0;
  let atkBon = 0;

  if (biome === 'swamp') {
    moveMinus += 1;
    defBon -= 1;
  } else if (biome === 'desert' || biome === 'snow') {
    moveMinus += 1;
  } else if (biome === 'hills') {
    shootBon += 1;
  } else if (biome === 'ruins') {
    defBon += 1;
  } else if (biome === 'forest') {
    biomeShootPen -= 1;
  } else if (biome === 'waste') {
    atkBon += 1;
  }

  if (weather === 'blizz') {
    weatherShootPen -= 2;
    moveMinus += 1;
  } else if (weather === 'sand' || weather === 'fog') {
    weatherShootPen -= 2;
  } else if (weather === 'rain' || weather === 'storm') {
    weatherShootPen -= 1;
  } else if (weather === 'heat') {
    defBon -= 1;
  }

  return {
    moveMinus,
    shootPen: Math.max(-2, biomeShootPen + weatherShootPen),
    shootBon,
    defBon,
    atkBon,
  };
}

/**
 * Deterministically generates a validated 18x12 BattlefieldArena from TacticalEncounterContext.
 */
export function generateBattlefieldArena(context) {
  validateTacticalEncounterContext(context);

  let type = 'open-field';
  if (context.surroundingTiles.isStronghold) {
    type = 'citadel-siege';
  } else if (context.surroundingTiles.riverCrossing || context.surroundingTiles.waterAdjacent) {
    type = 'river-crossing';
  } else if (context.surroundingTiles.cliffAdjacent) {
    type = 'mountain-pass';
  }

  const rng = makeRng(`${context.encounterId}|${context.worldId}|${context.cell[0]},${context.cell[1]}|${context.biome}|${context.weather}|${type}`);
  const cols = 18;
  const rows = 12;
  const alliedAnchors = DEFAULT_ALLIED_8_ANCHORS.map(([x, y]) => [x, y]);
  const enemyAnchors = DEFAULT_ENEMY_8_ANCHORS.map(([x, y]) => [x, y]);
  const modifiers = computeEnvironmentalModifiers(context.biome, context.weather);

  const blocked = [];
  const bridges = [];
  const obstacles = [];
  const reserved = new Set();
  const impassable = new Set();

  for (const [x, y] of alliedAnchors) reserved.add(cellKey(x, y));
  for (const [x, y] of enemyAnchors) reserved.add(cellKey(x, y));

  const addBlocked = (x, y) => {
    const k = cellKey(x, y);
    if (impassable.has(k)) return;
    blocked.push([x, y]);
    impassable.add(k);
    reserved.add(k);
  };

  if (type === 'river-crossing') {
    const northY = 2 + rng.nextInt(3); // 2, 3, or 4
    const southY = 7 + rng.nextInt(3); // 7, 8, or 9
    bridges.push({
      id: 'bridge-north',
      cells: [[8, northY], [9, northY]],
    });
    bridges.push({
      id: 'bridge-south',
      cells: [[8, southY], [9, southY]],
    });
    for (let y = 0; y < rows; y += 1) {
      if (y === northY || y === southY) {
        // Reserve bridge decks and direct west/east approaches so obstacles never choke crossings
        for (let x = 7; x <= 10; x += 1) reserved.add(cellKey(x, y));
      } else {
        addBlocked(8, y);
        addBlocked(9, y);
      }
    }
  } else if (type === 'citadel-siege') {
    // Fortified curtain wall along col 13 with a 2-cell central gatehouse breach at y = 5, 6
    for (let y = 0; y < rows; y += 1) {
      if (y === 5 || y === 6) {
        for (let x = 11; x <= 14; x += 1) reserved.add(cellKey(x, y));
      } else {
        addBlocked(13, y);
      }
    }
    const bastions = [[12, 4], [12, 7]];
    for (const [bx, by] of bastions) {
      obstacles.push({ coord: [bx, by], kind: 'bastion', height: 2 });
      impassable.add(cellKey(bx, by));
      reserved.add(cellKey(bx, by));
    }
  } else if (type === 'mountain-pass') {
    // Canyon cliff walls along top and bottom of maneuver zone
    for (let x = 4; x <= 13; x += 1) {
      addBlocked(x, 0);
      addBlocked(x, 11);
    }
    const topSpurX = 5 + rng.nextInt(4);
    const botSpurX = 9 + rng.nextInt(4);
    addBlocked(topSpurX, 1);
    addBlocked(botSpurX, 10);
  }

  const obsSpec = BIOME_OBSTACLE_SPECS[context.biome] || BIOME_OBSTACLE_SPECS.plains;

  const tryPlaceObstacle = (x, y) => {
    if (x < 4 || x > 13 || y < 0 || y >= rows) return false;
    const k = cellKey(x, y);
    if (reserved.has(k) || impassable.has(k)) return false;
    impassable.add(k);
    if (!anchorsConnected(cols, rows, impassable, alliedAnchors, enemyAnchors)) {
      impassable.delete(k);
      return false;
    }
    reserved.add(k);
    // Space out obstacles slightly for clean tactical lanes
    reserved.add(cellKey(x + 1, y));
    reserved.add(cellKey(x - 1, y));
    obstacles.push({ coord: [x, y], kind: obsSpec.kind, height: obsSpec.height });
    return true;
  };

  if (type === 'open-field') {
    const zones = [
      { xMin: 5, xSpan: 3, yMin: 1, ySpan: 4 },
      { xMin: 5, xSpan: 3, yMin: 7, ySpan: 4 },
      { xMin: 10, xSpan: 3, yMin: 1, ySpan: 4 },
      { xMin: 10, xSpan: 3, yMin: 7, ySpan: 4 },
    ];
    for (const z of zones) {
      let placed = false;
      for (let attempt = 0; attempt < 12 && !placed; attempt += 1) {
        const cx = z.xMin + rng.nextInt(z.xSpan);
        const cy = z.yMin + rng.nextInt(z.ySpan);
        placed = tryPlaceObstacle(cx, cy);
      }
      if (!placed) {
        for (let cx = z.xMin; cx < z.xMin + z.xSpan && !placed; cx += 1) {
          for (let cy = z.yMin; cy < z.yMin + z.ySpan && !placed; cy += 1) {
            placed = tryPlaceObstacle(cx, cy);
          }
        }
      }
    }
  } else if (type === 'river-crossing') {
    const zones = [
      { xMin: 5, xSpan: 2, yMin: 1, ySpan: 10 },
      { xMin: 11, xSpan: 2, yMin: 1, ySpan: 10 },
    ];
    for (const z of zones) {
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const cx = z.xMin + rng.nextInt(z.xSpan);
        const cy = z.yMin + rng.nextInt(z.ySpan);
        if (tryPlaceObstacle(cx, cy)) break;
      }
    }
  } else if (type === 'citadel-siege') {
    const zones = [
      { xMin: 6, xSpan: 4, yMin: 1, ySpan: 3 },
      { xMin: 6, xSpan: 4, yMin: 8, ySpan: 3 },
    ];
    for (const z of zones) {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const cx = z.xMin + rng.nextInt(z.xSpan);
        const cy = z.yMin + rng.nextInt(z.ySpan);
        if (tryPlaceObstacle(cx, cy)) break;
      }
    }
  } else if (type === 'mountain-pass') {
    const zones = [
      { xMin: 5, xSpan: 4, yMin: 2, ySpan: 3 },
      { xMin: 9, xSpan: 4, yMin: 7, ySpan: 3 },
      { xMin: 7, xSpan: 4, yMin: 4, ySpan: 4 },
    ];
    for (const z of zones) {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const cx = z.xMin + rng.nextInt(z.xSpan);
        const cy = z.yMin + rng.nextInt(z.ySpan);
        if (tryPlaceObstacle(cx, cy)) break;
      }
    }
  }

  let col0Clear = 0;
  for (let y = 0; y < rows; y += 1) {
    if (!impassable.has(cellKey(0, y))) col0Clear += 1;
  }
  if (col0Clear < 8) {
    throw new Error(`Arena column 0 clear capacity (${col0Clear}) is below 8`);
  }

  const arena = {
    type,
    cols,
    rows,
    biome: context.biome,
    weather: context.weather,
    blocked,
    bridges,
    obstacles,
    deployment: {
      allied: { x: 0, y: 0, w: 4, h: 12 },
      enemy: { x: 14, y: 0, w: 4, h: 12 },
    },
    alliedAnchors,
    enemyAnchors,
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
  const actualWorldId = world.id;
  const geometry = adventureGeometryForWorld(contract.geometry.adventure, world, state?.seed ?? 1000);
  const map = adventureMap(geometry);

  const cx = Math.floor(Number(cell?.[0] ?? 0));
  const cy = Math.floor(Number(cell?.[1] ?? 0));
  const neighbors = [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
  const masks = geometry.terrainMasks ?? world.geometry?.terrainMasks ?? world.terrainMasks ?? {};
  const inMask = (maskName, [x, y]) => (masks[maskName] ?? []).some(([mx, my]) => mx === x && my === y);

  let waterAdjacent = false;
  let riverCrossing = false;
  for (const [nx, ny] of neighbors) {
    const k = cellKey(nx, ny);
    if (map.terrain && map.terrain.get(k) === 'water') waterAdjacent = true;
    if (inMask('water', [nx, ny])) waterAdjacent = true;
    if (map.bridge && map.bridge.has(k)) riverCrossing = true;
  }
  if (map.bridge && map.bridge.has(cellKey(cx, cy))) riverCrossing = true;

  const cliffAdjacent = neighbors.some(c => inMask('cliff', c)) || inMask('cliff', [cx, cy]);

  const TERRAIN_TO_BIOME = {
    plains: 'plains',
    snow: 'snow',
    alpine: 'hills',
    stone: 'ruins',
    bog: 'swamp',
    sand: 'desert',
    savanna: 'desert',
    forest: 'forest',
    jungle: 'swamp',
    ash: 'waste',
  };
  let biome = 'plains';
  if (inMask('lava', [cx, cy])) biome = 'waste';
  else if (inMask('bog', [cx, cy])) biome = 'swamp';
  else if (inMask('cliff', [cx, cy])) biome = 'hills';
  else {
    const rawTerrain = world.defaultTerrain ?? world.geometry?.defaultTerrain ?? '';
    if (TERRAIN_TO_BIOME[rawTerrain]) {
      biome = TERRAIN_TO_BIOME[rawTerrain];
    } else {
      const worldBiomeStr = (world.biome || '').toLowerCase();
      for (const b of VALID_BIOMES) {
        if (worldBiomeStr.includes(b)) {
          biome = b;
          break;
        }
      }
    }
  }

  const worldBiomeStr = (world.biome || '').toLowerCase();
  const forestAdjacent = biome === 'forest'
    || inMask('forest', [cx, cy])
    || neighbors.some(c => inMask('forest', c))
    || worldBiomeStr.includes('forest')
    || worldBiomeStr.includes('woods');

  const isStronghold = Boolean((geometry.sites ?? []).some(site => {
    const [sx, sy, sw, sh] = site.rect ?? [-999, -999, 0, 0];
    return ['town', 'castle', 'capital', 'fortress', 'outpost-fort'].includes(site.id)
      && cx >= sx - 1 && cx <= sx + sw && cy >= sy - 1 && cy <= sy + sh;
  }));

  const weather = state?.weather && VALID_WEATHERS.includes(state.weather) ? state.weather : 'clear';
  const normalizedPack = enemyPack
    ? {
        id: enemyPack.id || `pack-${actualWorldId}-${cx}-${cy}`,
        tier: Number.isInteger(enemyPack.tier) ? Math.max(1, Math.min(7, enemyPack.tier)) : 1,
        stacks: (enemyPack.stacks || []).map((s, idx) => ({
          id: s.id || `e${idx}`,
          kind: s.kind || 'creature',
          ...(s.type ? { type: s.type } : {}),
          count: Number.isInteger(s.count) && s.count >= 1 ? s.count : 1,
          rank: Number.isInteger(s.rank) && s.rank >= 0 ? s.rank : 0,
        })),
      }
    : {
        id: `pack-${actualWorldId}-${cx}-${cy}`,
        tier: 1,
        stacks: [{ id: 'e0', kind: 'creature', type: 'wolf', count: 5, rank: 0 }],
      };

  const context = {
    encounterId: `enc-${actualWorldId}-${cx}-${cy}`,
    worldId: actualWorldId,
    cell: [cx, cy],
    origin: [state?.adventure?.x ?? cx, state?.adventure?.y ?? cy],
    biome,
    weather,
    surroundingTiles: {
      waterAdjacent,
      riverCrossing,
      cliffAdjacent,
      forestAdjacent,
      isStronghold,
    },
    enemyPack: normalizedPack,
  };

  validateTacticalEncounterContext(context);
  return context;
}
