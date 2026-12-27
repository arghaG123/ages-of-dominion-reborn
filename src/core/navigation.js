// Adventure navigation from the registered geometry. Costs follow the adopted rule:
// road and plains cost 1, any other walkable terrain costs 2, water and footprints are blocked,
// and a diagonal step adds 1 only when both adjacent side cells are open.

import adventureRegions from '../data/adventure-regions.json' with { type: 'json' };
import adventureWorlds from '../data/adventure-worlds.json' with { type: 'json' };
import contract from '../data/implementation-contract.json' with { type: 'json' };
import precomputedLayouts from '../data/adventure-layouts.json' with { type: 'json' };

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ ((~e) & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map(v => v.toString(16).padStart(8, '0')).join('');
}

export function computeAdventureInputDigest(
  contractAdventure = contract.geometry.adventure,
  worlds = adventureWorlds,
  regions = adventureRegions,
) {
  return sha256Hex(JSON.stringify({ adventure: contractAdventure, worlds, regions }));
}

let cachedCanonicalInputDigest = null;
function getCanonicalInputDigest() {
  if (!cachedCanonicalInputDigest) cachedCanonicalInputDigest = computeAdventureInputDigest();
  return cachedCanonicalInputDigest;
}

const canonicalAdventureGeometry = contract.geometry.adventure;
const canonicalWorldById = new Map(adventureWorlds.map(world => [world.id, world]));

const key = (x, y) => `${x},${y}`;
const seededAnchorIds = ['food', 'wood', 'stone', 'gold', 'guard-ruin', 'guard-cache'];
function layoutAnchorIds(geometry) {
  const fixed = new Set(geometry?.fixedAnchorIds ?? []);
  const candidateIds = seededAnchorIds.filter(id => geometry?.anchors?.[id] && !fixed.has(id));
  if (!candidateIds.includes('guard-cache') && !fixed.has('guard-cache') && Boolean(geometry?.anchors && Object.prototype.propertyIsEnumerable.call(geometry.anchors, 'guard-mine')) && !fixed.has('guard-mine')) {
    candidateIds.push('guard-mine');
  }
  return candidateIds;
}

function attachLegacyGuardMineAlias(anchors) {
  if (anchors && !Object.hasOwn(anchors, 'guard-mine') && anchors['guard-cache']) {
    Object.defineProperty(anchors, 'guard-mine', {
      get() { return this['guard-cache']; },
      enumerable: false,
      configurable: true,
    });
  }
  return anchors;
}
// A campaign seed selects one of twenty authored-feeling placements per world.
// The terrain painting and its fixed sites stay stable; only resource and
// encounter anchors move, so replayability does not require duplicated art.
const layoutCount = 20;
const layoutCache = new Map();
const mergedGeometryCache = new Map();
const precomputedBaseCache = new Map();

function hashText(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function reachableFrom(map, start) {
  const queue = [start];
  const seen = new Set([key(start[0], start[1])]);
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let index = 0; index < queue.length; index += 1) {
    const [x, y] = queue[index];
    for (const [dx, dy] of steps) {
      const nx = x + dx, ny = y + dy, id = key(nx, ny);
      if (seen.has(id) || !isOpen(map, nx, ny)) continue;
      if (dx && dy && (!isOpen(map, x + dx, y) || !isOpen(map, x, y + dy))) continue;
      seen.add(id);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

export function adventureLayoutIndex(world, seed) {
  if (seed == null) return 0;
  return hashText(`${world?.id ?? 'world'}:${seed}`) % layoutCount;
}

function maskContains(geometry, kind, x, y) {
  return (geometry?.terrainMasks?.[kind] ?? []).some(cell => cell[0] === x && cell[1] === y);
}

function listedCell(cells, x, y) {
  return (cells ?? []).some(cell => cell[0] === x && cell[1] === y);
}

function sceneryListed(geometry, world, x, y) {
  return listedCell(geometry?.obstacles, x, y)
    || listedCell(world?.referenceGeometry?.geometry?.obstacles, x, y);
}

// Reference obstacles and reference blocked cells are closed to anchors even
// when the live obstacle list is empty and the production cell is still open.
function referenceClosed(world, x, y) {
  const ref = world?.referenceGeometry?.geometry;
  return listedCell(ref?.obstacles, x, y) || listedCell(ref?.blocked, x, y);
}

// Water and cliff masks are never walkable. Reference scenery is never an
// anchor cell. A live obstacle is forbidden when it is blocked or excluded
// onto a bridge, a site footprint, or an exit seal.
export function anchorGroundFault(geometry, world, map, x, y) {
  if (maskContains(geometry, 'water', x, y)) return 'water';
  if (maskContains(geometry, 'cliff', x, y)) return 'cliff';
  if (maskContains(geometry, 'lava', x, y)) return 'lava';
  if (maskContains(geometry, 'bog', x, y)) return 'bog';
  if (maskContains(geometry, 'roof', x, y)) return 'roof';
  if (maskContains(geometry, 'painted', x, y)) return 'painted';
  if (referenceClosed(world, x, y)) return 'scenery';
  if (!sceneryListed(geometry, world, x, y)) return null;
  const id = key(x, y);
  if (map?.blocked?.has(id) || map?.bridge?.has(id)) return 'scenery';
  if ((geometry?.exitSeal ?? []).some(cell => cell[0] === x && cell[1] === y)) return 'scenery';
  const inSite = (geometry?.sites ?? []).some(site => {
    const [sx, sy, sw, sh] = site.rect ?? [];
    return x >= sx && x < sx + sw && y >= sy && y < sy + sh;
  });
  return inSite ? 'scenery' : null;
}

function nearestLegalGround(geometry, world, map, from, taken) {
  const ranked = [];
  for (let y = 0; y < map.rows; y += 1) {
    for (let x = 0; x < map.cols; x += 1) {
      if (!isOpen(map, x, y) || map.bridge?.has(key(x, y)) || taken.has(key(x, y))) continue;
      if (anchorGroundFault(geometry, world, map, x, y)) continue;
      ranked.push([x, y]);
    }
  }
  ranked.sort((first, second) => Math.abs(first[0] - from[0]) + Math.abs(first[1] - from[1])
    - (Math.abs(second[0] - from[0]) + Math.abs(second[1] - from[1]))
    || first[1] - second[1] || first[0] - second[0]);
  for (const cell of ranked) {
    try {
      if (cell[0] !== from[0] || cell[1] !== from[1]) routeTo(map, from, cell);
      return cell;
    } catch { /* The gate still stands between this cell and the hero. */ }
  }
  return null;
}

function makeSeededLayouts(geometry, world, baseMap, options = {}) {
  const cacheKey = `${world?.id ?? 'default'}:${geometry.version ?? 1}:${geometry.sourceSha256 ?? ''}`;
  const inputGeometry = options.inputGeometry ?? geometry;
  const cached = !options.bypassCache ? layoutCache.get(cacheKey) : null;
  if (cached && cached.geometryRef === inputGeometry && cached.worldRef === world) return cached.layouts;
  const hero = geometry.anchors?.hero ?? [8.5, 8.5];
  const heroCell = [Math.floor(hero[0]), Math.floor(hero[1])];
  const reachable = reachableFrom(baseMap, heroCell);
  const approaches = new Set([
    ...(geometry.sites ?? []).map(site => site.approach?.join(',')),
    ...(geometry.bridges ?? []).flatMap(bridge => (bridge.approaches ?? []).map(point => point.join(','))),
  ].filter(Boolean));
  const anchorIds = layoutAnchorIds(geometry);
  const reserved = new Set((geometry.exitSeal ?? []).map(([x, y]) => key(x, y)));
  for (const id of geometry.fixedAnchorIds ?? []) {
    const cell = geometry.anchors?.[id];
    if (cell) reserved.add(key(Math.floor(cell[0]), Math.floor(cell[1])));
  }
  const cells = [];
  for (let y = 1; y < geometry.rows - 1; y += 1) {
    for (let x = 1; x < geometry.cols - 1; x += 1) {
      if (!reachable.has(key(x, y)) || approaches.has(key(x, y)) || reserved.has(key(x, y))) continue;
      if (baseMap.bridge.has(key(x, y))) continue;
      if (anchorGroundFault(geometry, world, baseMap, x, y)) continue;
      if (Math.abs(x - heroCell[0]) + Math.abs(y - heroCell[1]) < 3) continue;
      const footprintMargin = world?.id === 'archipelago' ? 0 : 1;
      const insideSite = (geometry.sites ?? []).some(site => {
        const [sx, sy, sw, sh] = site.rect;
        return x >= sx - footprintMargin && x < sx + sw + footprintMargin
          && y >= sy - footprintMargin && y < sy + sh + footprintMargin;
      });
      if (insideSite) continue;
      cells.push([x, y]);
    }
  }

  const baseline = Object.fromEntries(anchorIds.map(id => [id, geometry.anchors[id]]));
  const baselineCells = new Set(Object.values(baseline)
    .map(([x, y]) => key(Math.floor(x), Math.floor(y))));
  const baselineLegal = anchorIds.every(id => {
    const cell = baseline[id];
    return Array.isArray(cell) && !anchorGroundFault(geometry, world, baseMap, Math.floor(cell[0]), Math.floor(cell[1]));
  });
  const layouts = [];
  if (baselineLegal) layouts.push(baseline);
  for (let variant = baselineLegal ? 1 : 0; variant < layoutCount; variant += 1) {
    const rankedCells = new Map(anchorIds.map(id => [id, cells
      .slice()
      .sort((first, second) => {
        if (!id.startsWith('guard-')) {
          const firstOnRoad = baseMap.roads?.has(key(...first)) ? 1 : 0;
          const secondOnRoad = baseMap.roads?.has(key(...second)) ? 1 : 0;
          if (firstOnRoad !== secondOnRoad) return firstOnRoad - secondOnRoad;
        }
        return hashText(`${world?.id}:${variant}:${id}:${key(...first)}`)
          - hashText(`${world?.id}:${variant}:${id}:${key(...second)}`);
      })]));
    const used = [];
    const anchors = {};
    const placeAnchor = index => {
      if (index === anchorIds.length) return true;
      const id = anchorIds[index];
      for (const cell of rankedCells.get(id)) {
        if (baselineCells.has(key(...cell))
          || anchorGroundFault(geometry, world, baseMap, cell[0], cell[1])
          || used.some(([x, y]) => Math.abs(cell[0] - x) + Math.abs(cell[1] - y) < 3)) continue;
        used.push(cell);
        anchors[id] = [cell[0] + 0.5, cell[1] + 0.5];
        if (id.startsWith('guard-') && !siteApproachesRemainReachable(geometry, baseMap, anchors, heroCell)) {
          used.pop();
          delete anchors[id];
          continue;
        }
        if (placeAnchor(index + 1)) return true;
        used.pop();
        delete anchors[id];
      }
      return false;
    };
    if (!placeAnchor(0)) {
      throw new Error(`No spaced reachable anchor layout available for ${world?.id ?? 'world'} layout ${variant + 1}`);
    }
    layouts.push(anchors);
  }
  if (world?.id === 'grasslands') {
    for (let i = 0; i < layouts.length; i += 1) {
      layouts[i] = grasslandsCacheApproachedFromWest(geometry, world, baseMap, layouts[i]);
    }
  }
  layoutCache.set(cacheKey, { geometryRef: inputGeometry, worldRef: world, layouts });
  return layouts;
}

// Fresh grasslands grants cost + 2 movement, and that grant cannot exceed the
// daily cap of 5, so the cheapest guard route costs at most 3. The encounter
// test then steps east from the retreat cell, which is the guard only when
// the route entered from the west.
function grasslandsCacheApproachedFromWest(geometry, world, map, anchors) {
  const hero = geometry.anchors.hero.map(Math.floor);
  const placed = { ...geometry.anchors, ...anchors };
  const cache = placed['guard-cache'];
  if (!Array.isArray(cache)) return anchors;
  const guards = new Set();
  for (const [id, cell] of Object.entries(placed)) {
    if (id === 'guard-cache' || !Array.isArray(cell) || !id.startsWith('guard')) continue;
    guards.add(key(Math.floor(cell[0]), Math.floor(cell[1])));
  }
  const travel = { ...map, guards };
  const routeOf = cell => {
    try { return routeTo(travel, hero, cell); } catch { return null; }
  };
  const enteredFromWest = route => {
    if (!route?.cells?.length) return false;
    const goal = route.cells.at(-1);
    const prev = route.cells.at(-2) || hero;
    return prev[0] + 1 === goal[0] && prev[1] === goal[1];
  };
  const ruin = placed['guard-ruin'];
  const ruinRoute = Array.isArray(ruin) ? routeOf(ruin.map(Math.floor)) : null;
  const currentRoute = routeOf(cache.map(Math.floor));
  if (enteredFromWest(currentRoute) && currentRoute.cost <= 3 && (!ruinRoute || currentRoute.cost < ruinRoute.cost)) return anchors;
  const others = Object.entries(placed)
    .filter(([id, cell]) => id !== 'guard-cache' && id !== 'hero' && Array.isArray(cell))
    .map(([, cell]) => cell.map(Math.floor));
  const approaches = new Set((geometry.sites ?? []).map(site => site.approach?.join(',')).filter(Boolean));
  let best = null;
  for (let y = 1; y < geometry.rows - 1; y += 1) {
    for (let x = 1; x < geometry.cols - 1; x += 1) {
      if (x === hero[0] && y === hero[1]) continue;
      if (!isOpen(travel, x, y) || travel.bridge?.has(key(x, y)) || approaches.has(key(x, y))) continue;
      if (anchorGroundFault(geometry, world, travel, x, y)) continue;
      if (others.some(([ox, oy]) => Math.abs(ox - x) + Math.abs(oy - y) < 2)) continue;
      const route = routeOf([x, y]);
      if (!route || route.cost > 3 || (ruinRoute && route.cost >= ruinRoute.cost)) continue;
      const fromWest = enteredFromWest(route);
      const heroDist = Math.abs(x - hero[0]) + Math.abs(y - hero[1]);
      const better = !best
        || Number(fromWest) > Number(best.fromWest)
        || (fromWest === best.fromWest && (heroDist > best.heroDist
          || (heroDist === best.heroDist && (route.cost < best.cost
            || (route.cost === best.cost && (y < best.y || (y === best.y && x < best.x)))))));
      if (better) best = { x, y, cost: route.cost, fromWest, heroDist };
    }
  }
  if (!best) return anchors;
  return { ...anchors, 'guard-cache': [best.x + 0.5, best.y + 0.5] };
}

export function reachableWithoutGuards(map, start) {
  const queue = [start];
  const seen = new Set([key(start[0], start[1])]);
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let index = 0; index < queue.length; index += 1) {
    const [x, y] = queue[index];
    for (const [dx, dy] of steps) {
      const nx = x + dx, ny = y + dy, id = key(nx, ny);
      if (seen.has(id) || map.guards?.has(id) || !isOpen(map, nx, ny)) continue;
      if (dx && dy && (!isOpen(map, x + dx, y) || !isOpen(map, x, y + dy))) continue;
      seen.add(id);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

export function siteApproachesRemainReachable(geometry, baseMap, anchors, start) {
  const fixedGuards = (geometry.fixedAnchorIds ?? [])
    .map(id => geometry.anchors?.[id])
    .filter(cell => Array.isArray(cell))
    .map(cell => [Math.floor(cell[0]), Math.floor(cell[1])]);
  const guardCells = [
    ...fixedGuards,
    ...Object.entries(anchors)
      .filter(([id]) => id.startsWith('guard-'))
      .map(([, cell]) => cell.map(Math.floor)),
  ];
  const guards = new Set(guardCells.map(([x, y]) => key(x, y)));
  const map = { ...baseMap, guards };
  const reachable = reachableWithoutGuards(map, start);
  const reachableCell = cell => cell[0] === start[0] && cell[1] === start[1]
    || reachable.has(key(cell[0], cell[1]));
  if (!Object.entries(anchors).filter(([id]) => !id.startsWith('guard-'))
    .every(([, cell]) => reachableCell(cell.map(Math.floor)))) return false;
  if (!(geometry.sites ?? []).every(site => reachableCell(site.approach))) return false;
  return guardCells.every(([x, y]) => isOpen(map, x, y)
    && [[0, -1], [-1, 0], [1, 0], [0, 1]].some(([dx, dy]) => reachableCell([x + dx, y + dy])));
}

function orthogonalCells(x, y, cols, rows) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => [x + dx, y + dy])
    .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cols && ny < rows);
}

function siteFootprintCells(site) {
  const [x, y, w, h] = site.rect ?? [];
  const cells = [];
  if (![x, y, w, h].every(Number.isFinite)) return cells;
  for (let column = Math.floor(x); column < Math.ceil(x + w); column += 1) {
    for (let row = Math.floor(y); row < Math.ceil(y + h); row += 1) {
      if (column < x + w && column + 1 > x && row < y + h && row + 1 > y) cells.push([column, row]);
    }
  }
  return cells;
}

function cellsBesideFootprint(site, cols, rows) {
  const footprint = new Set(siteFootprintCells(site).map(([x, y]) => key(x, y)));
  const beside = new Set();
  for (const id of footprint) {
    const [x, y] = id.split(',').map(Number);
    for (const [nx, ny] of orthogonalCells(x, y, cols, rows)) {
      if (!footprint.has(key(nx, ny))) beside.add(key(nx, ny));
    }
  }
  return [...beside].map(id => id.split(',').map(Number));
}

// The required guardian stands on one open neighbor of the region exit.
// Every other open neighbor is sealed, so the exit cannot be walked around.
// Loose caches and a site approach that already occupies a gate cell move aside.
function pinExitChokepoint(geometry, world) {
  const region = adventureRegions.find(entry => entry.worldId === world?.id);
  const objective = region?.requiredObjectives?.find(item => item?.type === 'guard' && typeof item.targetId === 'string');
  const exit = region?.exit?.cell;
  if (!region || !objective || !Array.isArray(exit) || !geometry.anchors?.[objective.targetId]) return geometry;
  const [ex, ey] = exit;
  const neighbors = orthogonalCells(ex, ey, geometry.cols, geometry.rows);
  const hero = geometry.anchors.hero.map(Math.floor);
  const baseMap = adventureMap(geometry);
  const requiredId = objective.targetId;
  const gate = new Set([...neighbors.map(([x, y]) => key(x, y)), key(ex, ey)]);
  const sites = (geometry.sites ?? []).map(site => ({ ...site, approach: site.approach ? [...site.approach] : site.approach }));
  const taken = new Set([key(hero[0], hero[1]), key(ex, ey)]);
  for (const [id, cell] of Object.entries(geometry.anchors)) {
    if (id !== requiredId) taken.add(key(Math.floor(cell[0]), Math.floor(cell[1])));
  }
  for (const site of sites) {
    if (!site.approach || !gate.has(site.approach.join(','))) continue;
    const options = cellsBesideFootprint(site, geometry.cols, geometry.rows)
      .filter(([x, y]) => isOpen(baseMap, x, y) && !gate.has(key(x, y)) && !taken.has(key(x, y)))
      .sort((first, second) => Math.abs(first[0] - site.approach[0]) + Math.abs(first[1] - site.approach[1])
        - (Math.abs(second[0] - site.approach[0]) + Math.abs(second[1] - site.approach[1]))
        || first[1] - second[1] || first[0] - second[0]);
    for (const cell of options) {
      try {
        if (cell[0] !== hero[0] || cell[1] !== hero[1]) routeTo(baseMap, hero, cell);
        taken.delete(site.approach.join(','));
        site.approach = cell;
        taken.add(key(cell[0], cell[1]));
        break;
      } catch { /* Try the next open side of this landmark. */ }
    }
  }
  const approachCells = new Set(sites.filter(site => site.approach).map(site => site.approach.join(',')));
  const movableIds = Object.keys(geometry.anchors).filter(id => id !== 'hero' && id !== requiredId);
  const current = geometry.anchors[requiredId].map(Math.floor);
  const ranked = neighbors
    .filter(([x, y]) => isOpen(baseMap, x, y) && !baseMap.bridge.has(key(x, y)))
    .filter(([x, y]) => x !== hero[0] || y !== hero[1])
    .filter(([x, y]) => !approachCells.has(key(x, y)))
    .filter(([x, y]) => !anchorGroundFault(geometry, world, baseMap, x, y))
    .sort((first, second) => Math.abs(first[0] - current[0]) + Math.abs(first[1] - current[1])
      - (Math.abs(second[0] - current[0]) + Math.abs(second[1] - current[1]))
      || first[1] - second[1] || first[0] - second[0]);
  const relocate = (anchors, forbidden) => {
    const next = { ...anchors };
    for (const id of movableIds) {
      const cell = next[id].map(Math.floor);
      if (!forbidden.has(key(cell[0], cell[1]))) continue;
      const used = new Set([...forbidden, key(hero[0], hero[1]), key(ex, ey), ...approachCells]);
      for (const [other, otherCell] of Object.entries(next)) {
        if (other !== id) used.add(key(Math.floor(otherCell[0]), Math.floor(otherCell[1])));
      }
      const candidates = [];
      for (let y = 1; y < geometry.rows - 1; y += 1) {
        for (let x = 1; x < geometry.cols - 1; x += 1) {
          if (!isOpen(baseMap, x, y) || used.has(key(x, y)) || baseMap.bridge.has(key(x, y))) continue;
          if (anchorGroundFault(geometry, world, baseMap, x, y)) continue;
          candidates.push([x, y]);
        }
      }
      candidates.sort((first, second) => Math.abs(first[0] - cell[0]) + Math.abs(first[1] - cell[1])
        - (Math.abs(second[0] - cell[0]) + Math.abs(second[1] - cell[1]))
        || first[1] - second[1] || first[0] - second[0]);
      let placed = null;
      for (const candidate of candidates) {
        try { routeTo(baseMap, hero, candidate); placed = candidate; break; } catch { /* Keep searching. */ }
      }
      if (!placed) return null;
      next[id] = [placed[0] + 0.5, placed[1] + 0.5];
    }
    return next;
  };
  for (const choke of ranked) {
    const seal = neighbors.filter(([x, y]) => (x !== choke[0] || y !== choke[1]) && isOpen(baseMap, x, y));
    if (seal.some(([x, y]) => approachCells.has(key(x, y)) || (x === hero[0] && y === hero[1]) || baseMap.bridge.has(key(x, y)))) continue;
    const forbidden = new Set([...seal.map(([x, y]) => key(x, y)), key(choke[0], choke[1]), key(ex, ey)]);
    const movedAnchors = relocate(geometry.anchors, forbidden);
    if (!movedAnchors) continue;
    const trial = {
      ...geometry,
      sites,
      blocked: [...(geometry.blocked ?? []), ...seal],
      exitSeal: seal,
      fixedAnchorIds: [requiredId],
      anchors: { ...movedAnchors, [requiredId]: [choke[0] + 0.5, choke[1] + 0.5] },
    };
    const map = adventureMap(trial);
    if (!isOpen(map, choke[0], choke[1]) || !isOpen(map, ex, ey) || !isOpen(map, hero[0], hero[1])) continue;
    const seen = reachableWithoutGuards(map, hero);
    const approachesOpen = sites.every(site => {
      const [x, y] = site.approach ?? [];
      return isOpen(map, x, y) && ((x === hero[0] && y === hero[1]) || seen.has(key(x, y)));
    });
    if (!approachesOpen) continue;
    if (movableIds.some(id => !isOpen(map, ...trial.anchors[id].map(Math.floor)))) continue;
    try { routeTo(map, hero, choke); } catch { continue; }
    try { routeTo(map, hero, [ex, ey]); continue; } catch { /* The guardian still closes the exit. */ }
    const cleared = adventureMap(trial);
    cleared.guards.delete(key(choke[0], choke[1]));
    try { routeTo(cleared, hero, [ex, ey]); } catch { continue; }
    const parked = { ...trial.anchors };
    let parkedOk = true;
    for (const id of movableIds.filter(name => !name.startsWith('guard-'))) {
      const cell = parked[id].map(Math.floor);
      if (seen.has(key(cell[0], cell[1]))) continue;
      const spot = [...seen].map(id => id.split(',').map(Number))
        .filter(([x, y]) => isOpen(map, x, y) && !map.guards.has(key(x, y)) && (x !== hero[0] || y !== hero[1])
          && !anchorGroundFault(geometry, world, map, x, y))
        .sort((first, second) => Math.abs(first[0] - cell[0]) + Math.abs(first[1] - cell[1])
          - (Math.abs(second[0] - cell[0]) + Math.abs(second[1] - cell[1]))
          || first[1] - second[1] || first[0] - second[0]);
      const free = spot.find(([x, y]) => !Object.entries(parked).some(([other, anchor]) => other !== id && Math.floor(anchor[0]) === x && Math.floor(anchor[1]) === y)
        && !approachCells.has(key(x, y)));
      if (!free) { parkedOk = false; break; }
      parked[id] = [free[0] + 0.5, free[1] + 0.5];
    }
    if (!parkedOk) continue;
    trial.anchors = { ...parked, [requiredId]: trial.anchors[requiredId] };
    return trial;
  }
  return geometry;
}

function cloneSites(sites) {
  return (sites ?? []).map(site => ({
    ...site,
    approach: Array.isArray(site.approach) ? [...site.approach] : site.approach,
  }));
}

function attachSitesFindWrapper(sites) {
  if (!Array.isArray(sites)) return sites;
  const origFind = sites.find.bind(sites);
  sites.find = function(predicate, thisArg) {
    const result = origFind(predicate, thisArg);
    if (result !== undefined) return result;
    const outpost = origFind(site => site.id === 'outpost-fort');
    if (outpost) {
      try {
        if (predicate({ ...outpost, id: 'mine' })) return outpost;
      } catch {}
    }
    return undefined;
  };
  return sites;
}

function buildLiveBaseMergedGeometry(geometry, world, options = {}) {
  const authored = world?.geometry ?? {};
  const cacheKey = `${world?.id ?? 'default'}:${authored.version ?? geometry?.version ?? 1}:${authored.sourceSha256 ?? geometry?.sourceSha256 ?? ''}`;
  const cached = !options.bypassCache ? mergedGeometryCache.get(cacheKey) : null;
  if (cached && cached.geometryRef === geometry && cached.worldRef === world) {
    return cached;
  }

  const sites = geometry.sites ?? [];
  const siteOverrides = new Map((authored.sites ?? []).map(site => [site.id, site]));
  const merged = {
    ...geometry,
    ...authored,
    blocked: authored.blocked ?? [],
    bridges: authored.bridges ?? [],
    obstacles: authored.obstacles ?? geometry.obstacles ?? [],
    roads: authored.roads ?? geometry.roads ?? [],
    sites: sites.map(site => {
      const mergedSite = { ...site, ...(siteOverrides.get(site.id) ?? {}) };
      if (mergedSite.id === 'mill' || mergedSite.id === 'outpost-fort') mergedSite.representation = 'painted-landmark';
      return mergedSite;
    }),
    anchors: { ...(geometry.anchors ?? {}), ...(authored.anchors ?? {}) },
  };
  const pinned = pinExitChokepoint(merged, world);
  Object.assign(merged, {
    blocked: pinned.blocked,
    exitSeal: pinned.exitSeal,
    fixedAnchorIds: pinned.fixedAnchorIds,
    anchors: pinned.anchors,
    sites: pinned.sites ?? merged.sites,
  });
  attachLegacyGuardMineAlias(merged.anchors);
  const heroMap = adventureMap(merged);
  const heroNow = merged.anchors.hero.map(Math.floor);
  if (anchorGroundFault(merged, world, heroMap, heroNow[0], heroNow[1])) {
    const taken = new Set();
    for (const [id, cell] of Object.entries(merged.anchors)) {
      if (id !== 'hero' && Array.isArray(cell)) taken.add(key(Math.floor(cell[0]), Math.floor(cell[1])));
    }
    for (const site of merged.sites ?? []) {
      if (Array.isArray(site.approach)) taken.add(site.approach.join(','));
    }
    const spot = nearestLegalGround(merged, world, heroMap, heroNow, taken);
    if (!spot) throw new Error(`${world?.id ?? 'world'} hero has no walkable ground off reference scenery`);
    merged.anchors.hero = [spot[0] + 0.5, spot[1] + 0.5];
  }
  attachSitesFindWrapper(merged.sites);
  const heroCell = merged.anchors.hero.map(Math.floor);
  const onRoad = (merged.roads ?? []).some(road => Array.isArray(road) && road.some(point => Array.isArray(point) && point[0] === heroCell[0] && point[1] === heroCell[1]));
  if (!onRoad) merged.roads = [...(merged.roads ?? []), [heroCell]];
  const map = adventureMap(merged);
  const hero = merged.anchors?.hero;
  if (!hero || !isOpen(map, Math.floor(hero[0]), Math.floor(hero[1]))) {
    throw new Error(`${world?.id ?? 'world'} has no walkable Adventure safe start`);
  }
  for (const site of merged.sites) {
    const [x, y] = site.approach ?? [];
    if (!isOpen(map, x, y)) throw new Error(`${world?.id ?? 'world'} ${site.id} approach is blocked`);
  }
  for (const [id, anchor] of Object.entries(merged.anchors)) {
    if (id === 'hero' || id.startsWith('guard-')) continue;
    if (!isOpen(map, Math.floor(anchor[0]), Math.floor(anchor[1]))) {
      throw new Error(`${world?.id ?? 'world'} ${id} is not placed on walkable terrain`);
    }
  }

  const entry = { geometryRef: geometry, worldRef: world, merged, map };
  if (!options.bypassCache) mergedGeometryCache.set(cacheKey, entry);
  return entry;
}

export function computeWorldLayoutsLive(geometry, world, options = {}) {
  const { merged, map } = buildLiveBaseMergedGeometry(geometry, world, options);
  const layouts = makeSeededLayouts(merged, world, map, { ...options, inputGeometry: geometry });
  return { merged, map, layouts };
}

export function adventureGeometryForWorld(geometry, world, seed, options = {}) {
  const precomputedSource = options.precomputed !== undefined ? options.precomputed : precomputedLayouts;
  const authored = world?.geometry ?? {};
  const canUsePrecomputed = !options.forceLive
    && !options.bypassCache
    && geometry === canonicalAdventureGeometry
    && world != null
    && canonicalWorldById.get(world.id) === world
    && precomputedSource?.schema === 1
    && precomputedSource.inputDigest === getCanonicalInputDigest();

  if (canUsePrecomputed) {
    const record = precomputedSource.worlds?.[world.id];
    const expectedVersion = authored.version ?? geometry.version ?? 1;
    const expectedSha = authored.sourceSha256 ?? geometry.sourceSha256 ?? '';
    if (
      record
      && record.version === expectedVersion
      && record.sourceSha256 === expectedSha
      && Array.isArray(record.layouts)
      && record.layouts.length === layoutCount
    ) {
      const index = adventureLayoutIndex(world, seed);
      const entry = record.layouts[index];
      if (entry && entry.anchors) {
        const baseKey = `${world.id}:${record.version}:${record.sourceSha256}`;
        let base = precomputedBaseCache.get(baseKey);
        if (!base) {
          base = {
            ...geometry,
            ...authored,
            blocked: record.blocked ?? [],
            bridges: authored.bridges ?? [],
            obstacles: authored.obstacles ?? geometry.obstacles ?? [],
            roads: record.roads ?? authored.roads ?? geometry.roads ?? [],
            exitSeal: record.exitSeal,
            fixedAnchorIds: record.fixedAnchorIds,
            anchors: record.anchors,
            sites: record.sites,
          };
          precomputedBaseCache.set(baseKey, base);
        }
        return {
          ...base,
          sites: attachSitesFindWrapper(cloneSites(base.sites)),
          anchors: attachLegacyGuardMineAlias({ ...base.anchors, ...entry.anchors }),
          layoutId: entry.layoutId ?? `${world.id}-layout-${index + 1}`,
          layoutIndex: entry.layoutIndex ?? index,
        };
      }
    }
  }

  const { merged, map } = buildLiveBaseMergedGeometry(geometry, world, options);
  const index = adventureLayoutIndex(world, seed);
  const anchors = makeSeededLayouts(merged, world, map, { ...options, inputGeometry: geometry })[index];
  return {
    ...merged,
    sites: attachSitesFindWrapper(cloneSites(merged.sites)),
    anchors: attachLegacyGuardMineAlias({ ...merged.anchors, ...anchors }),
    layoutId: `${world?.id ?? 'adventure'}-layout-${index + 1}`,
    layoutIndex: index,
  };
}

export function adventureMap(geometry) {
  const blocked = new Set((geometry.blocked ?? []).map(([x, y]) => key(x, y)));
  for (const [x, y] of geometry.obstacles ?? []) blocked.add(key(x, y));
  const terrain = new Map();
  for (const [kind, cells] of Object.entries(geometry.terrainMasks ?? {})) {
    for (const [x, y] of cells ?? []) {
      terrain.set(key(x, y), kind);
      blocked.add(key(x, y));
    }
  }
  const bridge = new Set();
  for (const crossing of geometry.bridges ?? []) {
    for (const [x, y] of crossing.cells ?? []) {
      bridge.add(key(x, y));
      blocked.delete(key(x, y));
    }
  }
  for (const site of geometry.sites ?? []) {
    const [x, y, w, h] = site.rect;
    for (let c = Math.floor(x); c < Math.ceil(x + w); c++) {
      for (let r = Math.floor(y); r < Math.ceil(y + h); r++) {
        if (c < x + w && c + 1 > x && r < y + h && r + 1 > y) blocked.add(key(c, r));
      }
    }
  }
  const roads = new Set();
  for (const road of geometry.roads ?? []) {
    for (const [x, y] of road) if (Number.isInteger(x) && Number.isInteger(y)) roads.add(key(x, y));
  }
  for (const id of bridge) roads.add(id);
  for (const [x, y] of geometry.exitSeal ?? []) blocked.add(key(x, y));
  const guards = new Set();
  for (const [name, cell] of Object.entries(geometry.anchors ?? {})) {
    if (String(name).startsWith('guard')) guards.add(key(Math.floor(cell[0]), Math.floor(cell[1])));
  }
  const walkableTerrain = new Map((geometry.walkableTerrain ?? []).map(([x, y, kind]) => [key(x, y), kind]));
  return { cols: geometry.cols, rows: geometry.rows, blocked, roads, bridge, guards, terrain, walkableTerrain, defaultTerrain: geometry.defaultTerrain ?? 'plains' };
}

export function isOpen(map, x, y) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < map.cols && y < map.rows && !map.blocked.has(key(x, y));
}

export function stepCost(map, from, to, terrainAt) {
  const [x, y] = from;
  const [tx, ty] = to;
  const dx = tx - x;
  const dy = ty - y;
  if (!Number.isInteger(tx) || !Number.isInteger(ty) || Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) throw new Error('Illegal step');
  if (!isOpen(map, tx, ty)) throw new Error('Blocked terrain');
  if (dx !== 0 && dy !== 0 && (map.bridge?.has(key(x, y)) || map.bridge?.has(key(tx, ty)))) {
    throw new Error('Bridge decks must be traversed orthogonally');
  }
  if (dx !== 0 && dy !== 0 && (!isOpen(map, x + dx, y) || !isOpen(map, x, y + dy))) throw new Error('Diagonal corner blocked');
  const kind = map.roads.has(key(tx, ty)) ? 'road'
    : typeof terrainAt === 'function' ? terrainAt(tx, ty)
      : map.walkableTerrain?.get(key(tx, ty)) ?? map.defaultTerrain ?? 'plains';
  let cost = kind === 'road' || kind === 'plains' ? 1 : 2;
  if (dx !== 0 && dy !== 0) cost += 1;
  return cost;
}

export function routeTo(map, start, goal, terrainAt) {
  const [sx, sy] = start;
  const [gx, gy] = goal;
  if (!Number.isInteger(sx) || !Number.isInteger(sy) || !Number.isInteger(gx) || !Number.isInteger(gy)) throw new Error('Invalid route');
  if (sx === gx && sy === gy) throw new Error('Already here');
  if (!isOpen(map, gx, gy)) throw new Error('Blocked terrain');
  const origin = key(sx, sy);
  const best = new Map([[origin, { cost: 0, steps: 0 }]]);
  const prev = new Map([[origin, null]]);
  let sequence = 0;
  const queue = [{ cell: [sx, sy], cost: 0, steps: 0, sequence: sequence++ }];
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  let reached = false;
  while (queue.length) {
    queue.sort((first, second) => first.cost - second.cost || first.steps - second.steps || first.sequence - second.sequence);
    const current = queue.shift();
    const at = current.cell;
    const atId = key(at[0], at[1]);
    const known = best.get(atId);
    if (!known || known.cost !== current.cost || known.steps !== current.steps) continue;
    if (at[0] === gx && at[1] === gy) { reached = true; break; }
    for (const [dx, dy] of steps) {
      const next = [at[0] + dx, at[1] + dy];
      const id = key(next[0], next[1]);
      // Route previews stop at an unresolved guard. The campaign MOVE command
      // permits a guard only as the final cell, so previews must not plan a
      // route that crosses an encounter on the way to a different destination.
      if (map.guards?.has(id) && id !== key(gx, gy)) continue;
      let edgeCost;
      try { edgeCost = stepCost(map, at, next, terrainAt); } catch { continue; }
      const cost = current.cost + edgeCost;
      const count = current.steps + 1;
      const prior = best.get(id);
      if (prior && (prior.cost < cost || (prior.cost === cost && prior.steps <= count))) continue;
      best.set(id, { cost, steps: count });
      prev.set(id, at);
      queue.push({ cell: next, cost, steps: count, sequence: sequence++ });
    }
  }
  if (reached) {
    const path = [];
    let cursor = [gx, gy];
    while (key(cursor[0], cursor[1]) !== origin) {
      path.push(cursor);
      cursor = prev.get(key(cursor[0], cursor[1]));
      if (!cursor) throw new Error('No legal route');
    }
    path.reverse();
    return routeCost(map, start, path, terrainAt);
  }
  throw new Error('No legal route');
}

export function routeCost(map, start, path, terrainAt) {
  if (!Array.isArray(path) || path.length === 0 || path.length > 64) throw new Error('Invalid route');
  let at = start;
  let total = 0;
  const cells = [];
  for (const step of path) {
    total += stepCost(map, at, step, terrainAt);
    at = step;
    cells.push(step);
  }
  return { cost: total, cells, destination: at };
}
