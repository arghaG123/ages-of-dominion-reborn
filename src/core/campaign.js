// Independently authored campaign; approved tables are injected as data.
import contract from '../data/implementation-contract.json' with { type: 'json' };
import adventureWorlds from '../data/adventure-worlds.json' with { type: 'json' };
import adventureRegions from '../data/adventure-regions.json' with { type: 'json' };
import naturalEnemies from '../data/natural-enemies.json' with { type: 'json' };

function ensureNaturalEnemies(data) {
  if (!data) return;
  if (!data.NATURAL_ENEMIES) {
    data.NATURAL_ENEMIES = naturalEnemies;
  }
  if (data.CREATURES && Object.getPrototypeOf(data.CREATURES) !== naturalEnemies) {
    Object.setPrototypeOf(data.CREATURES, naturalEnemies);
  }
}
import { adventureGeometryForWorld, adventureMap, isOpen, routeCost, routeTo } from './navigation.js';
import { addRankXp, createSkillOffer, duelReward, dwellingCost, dwellingPool, dwellingTerms, endDay, grantHeroXp, makePack, rankForXp, rollLoot } from './mechanics.js';
import { AGE_MILESTONES, GEAR_SLOTS, RIVALS, SKILL_IDS, gearBonus, agePrice, dailyMoves, forgeOffer, gateHp, heroStats, manaMax, marketQuote, recruitCost, stackReinforceCost, towerPurchaseCost, validItem } from './rules.js';
import { activeStackId, adoptBattle, autoDeploy, autoStep, calculateFirstAidRecovery, castSpell, createChallengeBattle, createDuelBattle, createEncounterBattle, createSkirmishBattle, defend, move as battleMove, placeDeployment, playOut, previewDuelPack, retreat, skipBonus, startDeployedBattle, strike, swapBattleReserve, validateBattle, wait as battleWait } from './battle.js';
import { adoptDefense, advanceDefense, autoPlaceDefense, beginDefenseWave, castDefense, createDefense, deployArmy, deployHero, earlyCall, pickupDefensePiece, placeTower, repositionDefensePiece, retreatDefense, settleDefenseParticipants, validateDefense } from './defense.js';
export const SCHEMA = 1;
export const HERO_BANNERS = ['crest-sun', 'crest-wolf', 'crest-lion', 'crest-dragon', 'crest-eagle', 'crest-crown', 'crest-moon', 'crest-bolt'];
export { gateHp, heroStats, manaMax, dailyMoves };
export function getRegionDefinition(id) {
  return adventureRegions.find(r => r.id === id || r.worldId === id) ?? null;
}
export function allRegionDefinitions() {
  return adventureRegions;
}
export function regionExitUnlocked(state, regionDef) {
  if (!regionDef || !Array.isArray(regionDef.requiredObjectives) || !state.adventure) return false;
  const geometry = adventureGeometry(state.adventureWorldId, state.seed);
  return regionDef.requiredObjectives.every(objective => {
    if (!objective || typeof objective.targetId !== 'string') return false;
    if (objective.type === 'guard') {
      const targetId = objective.targetId;
      const candidateIds = (targetId === 'guard-cache' || targetId === 'guard-mine')
        ? ['guard-cache', 'guard-mine']
        : [targetId];
      let anchor = null;
      for (const id of candidateIds) {
        if (Object.hasOwn(geometry.anchors, id) && Array.isArray(geometry.anchors[id])) {
          anchor = geometry.anchors[id];
          break;
        }
      }
      if (!anchor) anchor = geometry.anchors[targetId];
      if (!anchor && (targetId === 'guard-cache' || targetId === 'guard-mine')) {
        const fallbackId = Object.keys(geometry.anchors).find(k => k.startsWith('guard-') && k !== 'guard-ruin');
        if (fallbackId) anchor = geometry.anchors[fallbackId];
      }
      if (!anchor) return false;
      return state.adventure.resolvedGuards.includes(anchor.map(Math.floor).join(','));
    }
    if (objective.type === 'capture') {
      if (!geometry.sites.some(site => site.id === objective.targetId)) return false;
      return Boolean(state.adventure.capturedSettlements?.includes(objective.targetId));
    }
    return false;
  });
}

export function adventureJourneyComplete(state) {
  return adventureRegions.every(region => {
    const progress = region.worldId === state.adventureWorldId ? state.adventure : state.adventureRegions?.[region.worldId];
    return Boolean(progress && regionExitUnlocked({ ...state, adventureWorldId: region.worldId, adventure: progress }, region));
  });
}

const producers = { farm: ['food', .55], lumber: ['wood', .45], quarry: ['stone', .35], mine: ['gold', .25] };
const unique = new Set(['barracks', 'workshop', 'hall', 'armory']);
const resources = ['food', 'wood', 'stone', 'gold'];
export const DEFAULT_ADVENTURE_WORLD_ID = adventureWorlds[0].id;
const adventureWorldIds = new Set(adventureWorlds.map(world => world.id));
const adventureWorld = id => adventureWorlds.find(world => world.id === id);
const adventureGeometry = (id, seed) => adventureGeometryForWorld(contract.geometry.adventure, adventureWorld(id), seed);
const adventureMapForWorld = (id, seed) => adventureMap(adventureGeometry(id, seed));
const ADVENTURE_GEOMETRY_VERSION = 4;

function nearestReachableCell(geometry, map, target, preferred = []) {
  const start = geometry.anchors.hero.map(Math.floor);
  const preferredSet = new Set(preferred);
  const candidates = [];
  for (let y = 0; y < map.rows; y += 1) for (let x = 0; x < map.cols; x += 1) {
    if (!isOpen(map, x, y) || map.guards?.has(`${x},${y}`)) continue;
    candidates.push([x, y]);
  }
  candidates.sort((first, second) => {
    const firstId = first.join(','), secondId = second.join(',');
    const firstDistance = Math.abs(first[0] - target[0]) + Math.abs(first[1] - target[1]);
    const secondDistance = Math.abs(second[0] - target[0]) + Math.abs(second[1] - target[1]);
    return firstDistance - secondDistance
      || Number(preferredSet.has(secondId)) - Number(preferredSet.has(firstId))
      || first[1] - second[1] || first[0] - second[0];
  });
  for (const candidate of candidates) {
    try {
      if (candidate[0] === start[0] && candidate[1] === start[1]) return candidate;
      routeTo(map, start, candidate);
      return candidate;
    } catch { /* Choose the nearest reachable cell that keeps the journey valid. */ }
  }
  throw new Error('No reachable Adventure recovery cell');
}

function currentGuardCells(geometry) {
  return Object.entries(geometry.anchors)
    .filter(([id]) => id.startsWith('guard-'))
    .map(([id, point]) => ({ id, cell: point.map(Math.floor), key: point.map(Math.floor).join(',') }))
    .sort((first, second) => first.id.localeCompare(second.id));
}

function nearestGuardCell(guards, point) {
  return [...guards].sort((first, second) => {
    const distance = row => Math.abs(row.cell[0] - point[0]) + Math.abs(row.cell[1] - point[1]);
    return distance(first) - distance(second) || first.id.localeCompare(second.id);
  })[0];
}

function remapLegacyResolvedGuards(adventure, geometry) {
  if (!Array.isArray(adventure.resolvedGuards)) return;
  const guards = currentGuardCells(geometry);
  const guardKeys = new Set(guards.map(row => row.key));
  const pending = adventure.pendingEncounter;
  const pendingCell = pending && String(pending.status).startsWith('UNRESOLVED')
    && Array.isArray(pending.cell) && pending.cell.length === 2 && pending.cell.every(Number.isInteger)
    ? pending.cell
    : null;
  const pendingTarget = pendingCell && guards.length ? nearestGuardCell(guards, pendingCell)?.key : null;
  const used = new Set();
  const output = [];
  const oldCells = [];

  for (const rawValue of adventure.resolvedGuards) {
    let value = rawValue;
    // Remap legacy literal anchor IDs to concrete geometry coordinates
    if (value === 'guard-mine') {
      const replacement = guards.find(row => row.id !== 'guard-ruin') || guards[0];
      if (replacement) value = replacement.key;
    } else if (typeof value === 'string' && value.startsWith('guard-') && geometry.anchors?.[value]) {
      value = geometry.anchors[value].map(Math.floor).join(',');
    }

    // Skip unparseable non-coordinate tokens to prevent downstream validation crashes
    if (typeof value !== 'string' || !/^\d+,\d+$/.test(value)) continue;

    if (pendingCell && value === pendingCell.join(',')) continue;

    if (guardKeys.has(value) && value !== pendingTarget && !used.has(value)) {
      used.add(value);
      output.push(value);
    } else {
      const cell = value.split(',').map(Number);
      if (cell[0] >= 0 && cell[1] >= 0 && cell[0] < geometry.cols && cell[1] < geometry.rows) {
        oldCells.push(cell);
      }
    }
  }

  // Remap orphaned coordinates to nearest available current guard cell
  for (const oldCell of oldCells) {
    const availableGuards = guards.filter(row => row.key !== pendingTarget && !used.has(row.key));
    const target = nearestGuardCell(availableGuards, oldCell);
    if (target) {
      used.add(target.key);
      output.push(target.key);
    }
  }

  // Strictly filter output to keys present in current geometry. Guarantees no 'Invalid journey' errors.
  adventure.resolvedGuards = [...new Set(output.filter(key => guardKeys.has(key)))];
}

function relocateLegacyEncounter(state, geometry, map) {
  const adventure = state.adventure;
  const pending = adventure.pendingEncounter;
  if (!pending || !String(pending.status).startsWith('UNRESOLVED')) return false;
  if (!Array.isArray(pending.cell) || pending.cell.length !== 2 || !pending.cell.every(Number.isInteger)) return false;
  const guards = currentGuardCells(geometry).filter(row => !adventure.resolvedGuards.includes(row.key));
  if (!guards.length) return false;
  const { cell: targetCell } = nearestGuardCell(guards, pending.cell);
  const cell = targetCell;
  const oldOrigin = Array.isArray(pending.origin) && pending.origin.length === 2 && pending.origin.every(Number.isInteger)
    ? pending.origin
    : geometry.anchors.hero.map(Math.floor);
  const neighbors = [[0,-1],[-1,0],[1,0],[0,1]].map(([dx,dy]) => [cell[0] + dx, cell[1] + dy])
    .filter(([x,y]) => isOpen(map, x, y) && !map.guards.has(`${x},${y}`))
    .sort((first, second) => {
      const firstDistance = Math.abs(first[0] - oldOrigin[0]) + Math.abs(first[1] - oldOrigin[1]);
      const secondDistance = Math.abs(second[0] - oldOrigin[0]) + Math.abs(second[1] - oldOrigin[1]);
      return firstDistance - secondDistance || first[1] - second[1] || first[0] - second[0];
    });
  const start = geometry.anchors.hero.map(Math.floor);
  let origin = null;
  for (const candidate of neighbors) {
    try {
      if (candidate[0] === start[0] && candidate[1] === start[1]) { origin = candidate; break; }
      routeTo(map, start, candidate);
      origin = candidate;
      break;
    } catch { /* Try the next adjacent open cell. */ }
  }
  if (!origin) return false;
  adventure.x = cell[0];
  adventure.y = cell[1];
  const guardKey = cell.join(',');
  pending.id = `guard-${guardKey}`;
  pending.cell = cell;
  pending.origin = origin;
  if (!adventure.visited.includes(guardKey)) adventure.visited.push(guardKey);
  if (state.battle) {
    state.battle.adventureCell = cell;
    state.battle.origin = origin;
  }
  return true;
}

function reachableFromMapStart(geometry, map, cell) {
  const start = geometry.anchors.hero.map(Math.floor);
  if (cell[0] === start[0] && cell[1] === start[1]) return true;
  try { routeTo(map, start, cell); return true; }
  catch { return false; }
}

function reconcileShiftedResolvedGuards(adventure, geometry, guardKeys) {
  if (!Array.isArray(adventure.resolvedGuards) || !adventure.resolvedGuards.length) return;
  const isInBoundsCoordKey = value => {
    if (typeof value !== 'string' || !/^\d+,\d+$/.test(value)) return false;
    const [cx, cy] = value.split(',').map(Number);
    return cx >= 0 && cx < geometry.cols && cy >= 0 && cy < geometry.rows;
  };
  if (!adventure.resolvedGuards.some(value => isInBoundsCoordKey(value) && !guardKeys.has(value))) return;

  const guards = currentGuardCells(geometry);
  const pending = adventure.pendingEncounter;
  const pendingCell = pending && String(pending.status).startsWith('UNRESOLVED')
    && Array.isArray(pending.cell) && pending.cell.length === 2 && pending.cell.every(Number.isInteger)
    ? pending.cell
    : null;
  const pendingTarget = pendingCell && guards.length ? nearestGuardCell(guards, pendingCell)?.key : null;

  const used = new Set();
  const output = [];
  const shiftedCells = [];

  for (const value of adventure.resolvedGuards) {
    if (!isInBoundsCoordKey(value)) {
      // Preserve malformed or out-of-bounds strings so validate() still rejects them.
      output.push(value);
      continue;
    }
    if (pendingCell && value === pendingCell.join(',')) continue;
    if (guardKeys.has(value) && value !== pendingTarget && !used.has(value)) {
      used.add(value);
      output.push(value);
    } else if (!guardKeys.has(value)) {
      shiftedCells.push(value.split(',').map(Number));
    }
  }

  for (const oldCell of shiftedCells) {
    const availableGuards = guards.filter(row => row.key !== pendingTarget && !used.has(row.key));
    const target = nearestGuardCell(availableGuards, oldCell);
    if (target) {
      used.add(target.key);
      output.push(target.key);
    }
  }

  adventure.resolvedGuards = output;
}

export function reconcileAdventureSeal(adventure, worldId, seed, state = null) {
  if (!adventure || adventure.geometryVersion !== ADVENTURE_GEOMETRY_VERSION) return;
  const geometry = adventureGeometry(worldId, seed);
  const map = adventureMap(geometry);
  const guardKeys = new Set(currentGuardCells(geometry).map(row => row.key));
  if (Array.isArray(adventure.resolvedGuards) && adventure.resolvedGuards.some(value => typeof value === 'string' && value.startsWith('guard-'))) {
    remapLegacyResolvedGuards(adventure, geometry);
  }
  reconcileShiftedResolvedGuards(adventure, geometry, guardKeys);
  const pending = adventure.pendingEncounter;
  if (state && pending && String(pending.status).startsWith('UNRESOLVED') && Array.isArray(pending.cell) && !guardKeys.has(pending.cell.join(','))) {
    relocateLegacyEncounter(state, geometry, map);
  }
  const standingOnBlocked = Number.isInteger(adventure.x) && Number.isInteger(adventure.y)
    && adventure.x >= 0 && adventure.x < map.cols && adventure.y >= 0 && adventure.y < map.rows
    && (!isOpen(map, adventure.x, adventure.y)
      || (geometry.exitSeal ?? []).some(([x, y]) => x === adventure.x && y === adventure.y));
  if (standingOnBlocked) {
    try {
      const preferred = Array.isArray(adventure.visited) ? adventure.visited : [];
      [adventure.x, adventure.y] = nearestReachableCell(geometry, map, [adventure.x, adventure.y], preferred);
      const recovered = `${adventure.x},${adventure.y}`;
      if (Array.isArray(adventure.visited) && !adventure.visited.includes(recovered)) adventure.visited.push(recovered);
    } catch { /* Validation reports a position that still has no open cell. */ }
  }
  if (state?.defense && Array.isArray(state.defense.adventureOrigin)
    && state.defense.adventureOrigin[0] >= 0 && state.defense.adventureOrigin[0] < map.cols
    && state.defense.adventureOrigin[1] >= 0 && state.defense.adventureOrigin[1] < map.rows
    && !isOpen(map, state.defense.adventureOrigin[0], state.defense.adventureOrigin[1])) {
    try {
      const preferred = Array.isArray(adventure.visited) ? adventure.visited : [];
      state.defense.adventureOrigin = nearestReachableCell(geometry, map, state.defense.adventureOrigin, preferred);
    } catch { /* keep existing */ }
  }
  if (pending && Array.isArray(pending.origin)
    && pending.origin[0] >= 0 && pending.origin[0] < map.cols
    && pending.origin[1] >= 0 && pending.origin[1] < map.rows
    && !isOpen(map, pending.origin[0], pending.origin[1])) {
    try {
      const preferred = Array.isArray(adventure.visited) ? adventure.visited : [];
      pending.origin = nearestReachableCell(geometry, map, pending.origin, preferred);
    } catch { /* keep existing */ }
  }
  if (adventure.lastTravel) {
    try {
      const receipt = adventure.lastTravel;
      if (routeCost(map, receipt.from, receipt.path).cost !== receipt.cost) adventure.lastTravel = null;
    } catch { adventure.lastTravel = null; }
  }
  if (adventure.encounterPacks && typeof adventure.encounterPacks === 'object' && !Array.isArray(adventure.encounterPacks)) {
    for (const packKey of Object.keys(adventure.encounterPacks)) {
      if (!guardKeys.has(packKey)) delete adventure.encounterPacks[packKey];
    }
  }
}

function migrateSingleAdventureGeometry(adventure, worldId, seed, state = null) {
  if (!adventure || typeof adventure !== 'object' || Array.isArray(adventure)) return;
  const fromVersion = missing(adventure, 'geometryVersion') ? 1 : adventure.geometryVersion;
  if (fromVersion === ADVENTURE_GEOMETRY_VERSION) {
    reconcileAdventureSeal(adventure, worldId, seed, state);
    return;
  }
  if (![1, 2, 3].includes(fromVersion)) return;
  // v1 and v2 may need remapping; v3 to v4 only adjusts two site hitboxes.
  // Only coordinates that are invalid or disconnected from the current safe start move.
  const geometry = adventureGeometry(worldId, seed);
  const map = adventureMap(geometry);
  if (missing(adventure, 'resolvedGuards')) adventure.resolvedGuards = [];
  if (fromVersion <= 2) remapLegacyResolvedGuards(adventure, geometry);
  if (missing(adventure, 'visited')) adventure.visited = [];
  const visited = Array.isArray(adventure.visited) ? adventure.visited : [];
  const preferred = visited.filter(value => typeof value === 'string' && /^\d+,\d+$/.test(value));
  const oldPosition = Number.isInteger(adventure.x) && Number.isInteger(adventure.y)
    ? [adventure.x, adventure.y]
    : geometry.anchors.hero.map(Math.floor);
  const pending = adventure.pendingEncounter;
  const pendingCell = pending?.cell;
  const preserveVersion3Encounter = fromVersion === 3
    && pending && String(pending.status).startsWith('UNRESOLVED')
    && Array.isArray(pendingCell) && pendingCell.length === 2 && pendingCell.every(Number.isInteger)
    && pendingCell[0] === oldPosition[0] && pendingCell[1] === oldPosition[1]
    && map.guards.has(pendingCell.join(','))
    && Array.isArray(pending.origin) && pending.origin.length === 2 && pending.origin.every(Number.isInteger)
    && isOpen(map, ...pending.origin) && reachableFromMapStart(geometry, map, pending.origin);
  const relocatedEncounter = state && fromVersion <= 2
    ? relocateLegacyEncounter(state, geometry, map)
    : state && fromVersion === 3 && pending && String(pending.status).startsWith('UNRESOLVED') && !preserveVersion3Encounter
      ? relocateLegacyEncounter(state, geometry, map)
      : false;
  if (!relocatedEncounter && !preserveVersion3Encounter
    && (!isOpen(map, ...oldPosition) || map.guards.has(oldPosition.join(','))
      || !reachableFromMapStart(geometry, map, oldPosition))) {
    [adventure.x, adventure.y] = nearestReachableCell(geometry, map, oldPosition, preferred);
  }
  if (!Number.isInteger(adventure.x) || !Number.isInteger(adventure.y)) {
    [adventure.x, adventure.y] = geometry.anchors.hero.map(Math.floor);
  }
  if (state?.battle && Array.isArray(state.battle.adventureCell)) {
    state.battle.adventureCell = [adventure.x, adventure.y];
    if (Array.isArray(state.battle.origin)
      && (!isOpen(map, ...state.battle.origin) || !reachableFromMapStart(geometry, map, state.battle.origin))) {
      state.battle.origin = nearestReachableCell(geometry, map, state.battle.origin, preferred);
    }
  }
  const recovered = `${adventure.x},${adventure.y}`;
  if (Array.isArray(adventure.visited) && !adventure.visited.includes(recovered)) adventure.visited.push(recovered);
  adventure.geometryVersion = ADVENTURE_GEOMETRY_VERSION;
}
function migrateAdventureGeometry(state) {
  migrateSingleAdventureGeometry(state.adventure, state.adventureWorldId, state.seed, state);
}

const SITE_EVENT_CHOICES = {
  smith: ['pay', 'decline'],
  refugees: ['feed', 'conscript', 'decline'],
  battlefield: ['scavenge', 'salvage', 'decline'],
  witch: ['learn', 'decline'],
  treasure: ['claim', 'decline'],
};
function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (isPlainObject(value)) {
    const keys = Object.keys(value).filter(k => value[k] !== undefined).sort();
    return `{${keys.map(k => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
function hasAdventureRegionRewardConflict(active, archived) {
  if (!active || !archived) return false;
  return canonicalJson(active.siteEvent ?? null) !== canonicalJson(archived.siteEvent ?? null);
}
function isValidTreasureGear(tg, maxAge = 7) {
  return isPlainObject(tg)
    && tg.kind === 'gear'
    && GEAR_SLOTS.includes(tg.slot)
    && Number.isInteger(tg.age) && tg.age >= 0 && tg.age <= Math.min(7, maxAge)
    && (tg.quality === 1 || tg.quality === 2);
}
function isValidTreasureBreakdown(tb, expectedGold) {
  return isPlainObject(tb)
    && Number.isSafeInteger(tb.base) && tb.base >= 1
    && Number.isSafeInteger(tb.bonus) && tb.bonus >= 0
    && Number.isSafeInteger(tb.total) && tb.base + tb.bonus === tb.total
    && tb.total === expectedGold;
}
function adoptSiteEvent(ev, data, maxAge = 7) {
  if (!isPlainObject(ev)) return;
  if (ev.kind === 'treasure' && missing(ev, 'treasureBreakdown')) {
    // Synthesize pre-breakdown metadata only for otherwise complete, valid legacy treasure events.
    if (typeof ev.resolved === 'boolean'
      && Number.isSafeInteger(ev.treasureGold) && ev.treasureGold >= 1
      && isValidTreasureGear(ev.treasureGear, maxAge)
      && (ev.treasureArtifactId == null || (typeof ev.treasureArtifactId === 'string' && Object.hasOwn(data.ARTIFACTS, ev.treasureArtifactId)))) {
      ev.treasureBreakdown = { base: ev.treasureGold, bonus: 0, total: ev.treasureGold };
    }
  }
}

function validateAdventureRegion(s, worldId, a, data, active = false) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) throw new Error('Invalid region state');
  if (a.capturedSettlements != null && !Array.isArray(a.capturedSettlements)) throw new Error('Invalid captured settlements');
  const geometry = adventureGeometry(worldId, s.seed);
  const map = adventureMap(geometry);
  const maxLogisticsMove = 3;
  const historicalMoveCap = 8 + maxLogisticsMove + (gearBonus({ kind: 'gear', slot: 'boots', age: 7, quality: 3 }).move || 0) + Object.values(data.ARTIFACTS).reduce((sum, item) => sum + Math.max(0, item.b?.move || 0), 0);
  if (a.moves > (active ? dailyMoves(s, data) : historicalMoveCap)) throw new Error('Invalid journey');
  if (!Number.isInteger(a.geometryVersion) || a.geometryVersion !== ADVENTURE_GEOMETRY_VERSION) throw new Error('Invalid Adventure geometry version');
  if (!Number.isInteger(a.x) || !Number.isInteger(a.y) || !map || !Number.isSafeInteger(a.moves) || a.moves < 0 || (active && a.moves > dailyMoves(s, data)) || typeof a.atTown !== 'boolean' || !Array.isArray(a.visited) || !Array.isArray(a.resolvedGuards)) throw new Error('Invalid journey');
  const cacheIds = resources.filter(id => Object.hasOwn(geometry.anchors, id));
  if (!a.cacheOffers || typeof a.cacheOffers !== 'object' || Array.isArray(a.cacheOffers) || Object.keys(a.cacheOffers).length !== cacheIds.length || cacheIds.some(id => !Number.isInteger(a.cacheOffers[id]) || a.cacheOffers[id] < 1) || !Array.isArray(a.collectedCaches) || new Set(a.collectedCaches).size !== a.collectedCaches.length || a.collectedCaches.some(id => !cacheIds.includes(id))) throw new Error('Invalid Adventure caches');
  if (Object.hasOwn(a, 'cacheOffersFrozen') && typeof a.cacheOffersFrozen !== 'boolean') throw new Error('Invalid Adventure cache metadata');
  if (Object.hasOwn(a, 'cacheOfferBreakdown') && a.cacheOfferBreakdown != null) {
    if (typeof a.cacheOfferBreakdown !== 'object' || Array.isArray(a.cacheOfferBreakdown)) throw new Error('Invalid Adventure cache breakdown');
    for (const id of cacheIds) {
      const entry = a.cacheOfferBreakdown[id];
      if (!entry || typeof entry !== 'object' || !Number.isInteger(entry.base) || entry.base < 1 || !Number.isInteger(entry.bonus) || entry.bonus < 0 || !Number.isInteger(entry.total) || entry.base + entry.bonus !== entry.total || entry.total !== a.cacheOffers[id]) {
        throw new Error('Invalid Adventure cache breakdown');
      }
    }
  }
  const siteOfferKeys = ['millFood', 'mineGold', 'ruinXp'];
  const claimedSiteIds = ['mill', 'mine', 'ruin', 'shrine', 'outpost-fort'];
  if (!a.siteOffers || typeof a.siteOffers !== 'object' || Array.isArray(a.siteOffers) || Object.keys(a.siteOffers).sort().join(',') !== siteOfferKeys.join(',') || siteOfferKeys.some(id => !Number.isInteger(a.siteOffers[id]) || a.siteOffers[id] < 1) || !Array.isArray(a.claimedSites) || new Set(a.claimedSites).size !== a.claimedSites.length || a.claimedSites.some(id => !claimedSiteIds.includes(id))) throw new Error('Invalid Adventure site offers');
  if (Object.hasOwn(a, 'townResupplied') && typeof a.townResupplied !== 'boolean') throw new Error('Invalid town resupply record');
  if (a.siteEvent != null) {
    const ev = a.siteEvent;
    if (!isPlainObject(ev) || !Object.hasOwn(SITE_EVENT_CHOICES, ev.kind) || typeof ev.resolved !== 'boolean') {
      throw new Error('Invalid site event');
    }
    const allowedChoices = SITE_EVENT_CHOICES[ev.kind];
    if (ev.choice != null && !allowedChoices.includes(ev.choice)) throw new Error('Invalid site event');
    if (!ev.resolved && ev.choice != null) throw new Error('Invalid site event');
    if (ev.resolved && !allowedChoices.includes(ev.choice)) throw new Error('Invalid site event');
    if (ev.salvageSlot != null && !GEAR_SLOTS.includes(ev.salvageSlot)) throw new Error('Invalid site event');
    if (ev.kind === 'battlefield' && !GEAR_SLOTS.includes(ev.salvageSlot)) throw new Error('Invalid site event');
    if (ev.spellId != null && (typeof ev.spellId !== 'string' || !Object.hasOwn(data.SPELLS, ev.spellId))) throw new Error('Invalid site event');
    if (ev.kind === 'treasure') {
      if (!Number.isSafeInteger(ev.treasureGold) || ev.treasureGold < 1) throw new Error('Invalid site event');
      if (!isValidTreasureBreakdown(ev.treasureBreakdown, ev.treasureGold)) throw new Error('Invalid site event');
      if (!isValidTreasureGear(ev.treasureGear, s.age)) throw new Error('Invalid site event');
      if (ev.treasureArtifactId != null && (typeof ev.treasureArtifactId !== 'string' || !Object.hasOwn(data.ARTIFACTS, ev.treasureArtifactId))) {
        throw new Error('Invalid site event');
      }
    } else {
      if (ev.treasureGold != null && (!Number.isSafeInteger(ev.treasureGold) || ev.treasureGold < 1)) throw new Error('Invalid site event');
      if (ev.treasureBreakdown != null && !isValidTreasureBreakdown(ev.treasureBreakdown, ev.treasureGold)) throw new Error('Invalid site event');
      if (ev.treasureGear != null && !isValidTreasureGear(ev.treasureGear, s.age)) throw new Error('Invalid site event');
      if (ev.treasureArtifactId != null && (typeof ev.treasureArtifactId !== 'string' || !Object.hasOwn(data.ARTIFACTS, ev.treasureArtifactId))) {
        throw new Error('Invalid site event');
      }
    }
  }
  const open = a.x >= 0 && a.y >= 0 && a.x < map.cols && a.y < map.rows && !map.blocked.has(`${a.x},${a.y}`);
  if (!open) throw new Error('Invalid journey');
  if (a.pendingEncounter != null) {
    const pending = a.pendingEncounter;
    if (typeof pending.id !== 'string' || !Array.isArray(pending.cell) || pending.cell.length !== 2 || typeof pending.status !== 'string') throw new Error('Invalid encounter');
  }

  const point = cell => Array.isArray(cell) && cell.length === 2 && cell.every(Number.isInteger)
    && cell[0] >= 0 && cell[0] < geometry.cols && cell[1] >= 0 && cell[1] < geometry.rows;
  const validCellKey = value => typeof value === 'string' && /^\d+,\d+$/.test(value) && point(value.split(',').map(Number));
  const unique = values => new Set(values).size === values.length;
  const guardKeys = new Set(Object.entries(geometry.anchors).filter(([id]) => id.startsWith('guard-')).map(([,cell]) => cell.map(Math.floor).join(',')));
  if (!unique(a.visited) || !a.visited.every(validCellKey) || !unique(a.resolvedGuards) || !a.resolvedGuards.every(key => guardKeys.has(key))) throw new Error('Invalid journey');
  if (a.capturedSettlements != null && (!unique(a.capturedSettlements) || a.capturedSettlements.some(id => !['ruin','mill','mine','town','outpost-fort'].includes(id)))) throw new Error('Invalid captured settlements');
  if (a.encounterPacks != null && (typeof a.encounterPacks !== 'object' || Array.isArray(a.encounterPacks)
    || Object.entries(a.encounterPacks).some(([key, pack]) => !guardKeys.has(key) || !validEncounterPack(pack, data)))) throw new Error('Invalid encounter packs');
  if (a.lastTravel != null) {
    const receipt = a.lastTravel;
    if (!receipt || typeof receipt.id !== 'string' || !point(receipt.from) || !Array.isArray(receipt.path)
      || !receipt.path.every(point) || !Number.isInteger(receipt.cost)
      || routeCost(map, receipt.from, receipt.path).cost !== receipt.cost) throw new Error('Invalid travel receipt');
  }
  if (a.pendingEncounter) {
    const pending = a.pendingEncounter;
    if (!point(pending.cell) || !point(pending.origin) || !guardKeys.has(pending.cell.join(','))
      || !pending.status.startsWith('UNRESOLVED') || !validEncounterPack(pending.pack, data)
      || (pending.retreated != null && typeof pending.retreated !== 'boolean')) throw new Error('Invalid encounter');
  }
}
function validEncounterPack(pack, data) {
  ensureNaturalEnemies(data);
  return Boolean(pack && Array.isArray(pack.stacks) && pack.stacks.length > 0 && pack.stacks.length <= 10
    && pack.stacks.every(stack => stack && ['role','creature'].includes(stack.kind)
      && (stack.kind === 'role' ? data.ROLES[stack.type] : (data.NATURAL_ENEMIES?.[stack.type] || naturalEnemies[stack.type] || data.CREATURES[stack.type]))
      && Number.isInteger(stack.count) && stack.count > 0 && Number.isInteger(stack.age) && stack.age >= 0 && stack.age <= 7));
}
function claimedKnowledge(s) {
  const regions = { ...(s.adventureRegions || {}), ...(s.adventure ? { [s.adventureWorldId]: s.adventure } : {}) };
  const sources = s.hero.shrineGrantSources;
  if (!Array.isArray(sources) || new Set(sources).size !== sources.length
    || sources.some(id => getRegionDefinition(id)?.shrine?.type !== 'kno' || !regions[id]?.claimedSites?.includes('shrine'))) throw new Error('Invalid shrine bonus sources');
  return sources.length;
}

function applyAdventureShrine(s, data, requestedType, offerOnly = false) {
  if (!s.adventure || s.adventure.atTown) throw new Error('Not traveling');
  if (s.adventure.pendingEncounter) throw new Error('Clear the guard first');
  if (getRegionDefinition(s.adventureWorldId)?.shrine?.type !== requestedType) throw new Error('Wrong shrine type');
  if (!atAdventureSite(s, 'shrine')) throw new Error('Reach the shrine first');
  if (s.adventure.claimedSites.includes('shrine')) throw new Error('Shrine already visited');
  if (s.hero.offers.some(offer => !offer.chosen && !offer.declined)) throw new Error('Resolve the pending skill offer first');
  if (requestedType === 'spell' && s.hero.skills.wisdom >= 3) throw new Error('Wisdom is already at maximum rank');
  if (requestedType === 'skill' || (requestedType === 'spell' && offerOnly)) {
    const offer = requestedType === 'skill' ? createSkillOffer(s) : { level: s.hero.level, choices: ['wisdom'] };
    if (offer) s.hero.offers.push({ ...offer, source: 'adventure-shrine', siteId: 'shrine', regionId: s.adventureWorldId });
    else s.adventure.claimedSites.push('shrine');
  } else {
    if (requestedType === 'spell') s.hero.skills.wisdom += 1;
    else if (requestedType === 'kno') {
      s.hero.shrineBonus ??= { atk: 0, def: 0, pow: 0, kno: 0 };
      if (s.hero.shrineGrantSources.includes(s.adventureWorldId)) throw new Error('Shrine already visited');
      s.hero.shrineGrantSources.push(s.adventureWorldId);
      s.hero.shrineBonus.kno += 1;
      s.hero.mana = Math.min(manaMax(s, data), s.hero.mana + 10);
    } else if (requestedType === 'xp') grantHeroXp(s, data, 150, levelOf(s, 'hall'));
    else throw new Error('Unknown shrine type');
    s.adventure.claimedSites.push('shrine');
  }
  syncActiveAdventure(s);
}
function adventureDefenseSite(s, siteId) {
  const region = getRegionDefinition(s.adventureWorldId);
  const site = adventureGeometry(s.adventureWorldId, s.seed).sites.find(site => site.id === siteId);
  if (!site || siteId !== 'town' || !region?.settlement?.hostile) throw new Error('Unknown hostile Adventure site');
  if (!s.adventure || s.adventure.atTown || s.adventure.pendingEncounter) throw new Error('Clear the guard first');
  if (s.adventure.capturedSettlements?.includes(siteId)) throw new Error('Adventure site already captured');
  if (s.adventure.x !== site.approach[0] || s.adventure.y !== site.approach[1]) throw new Error('Reach the hostile site approach first');
  return site;
}

export function newCampaign(contract, data, now, seed = 123456789, adventureWorldId = DEFAULT_ADVENTURE_WORLD_ID, options = {}) {
  const originalSpellLearning = Boolean(options?.originalSpellLearning);
  const starterSpell = data.CLASSES.knight?.spell;
  const state = {
    schema: SCHEMA, id: `campaign-${seed}`, revision: 0, seed, rngState: seed >>> 0,
    adventureWorldId,
    adventureRegions: {},
    originalSpellLearning,
    age: 0, day: 1, resources: { food: 250, wood: 250, stone: 160, gold: 150 },
    plots: contract.geometry.kingdom.sites.map(s => ({ id: s.id, type: s.id === 'townhall' ? 'townhall' : null, level: s.id === 'townhall' ? 1 : 0 })),
    walls: { level: 0 }, buildJobs: [], clock: now,
    hero: {
      id: 'hero-1', name: 'Commander', banner: 'crest-sun', class: 'knight', level: 1, xp: 0, points: 0,
      growth: { atk: 0, def: 0, pow: 0, kno: 0 }, bonus: { atk: 0, def: 0, pow: 0, kno: 0 },
      shrineBonus: { atk: 0, def: 0, pow: 0, kno: 0 }, shrineGrantSources: [], offers: [], mana: 10,
      ...(originalSpellLearning ? { spells: [...new Set([starterSpell, 'arrow'].filter(Boolean))] } : {}),
      skills: Object.fromEntries(SKILL_IDS.map(k => [k, 0])), equip: Object.fromEntries(contract.slots.map(k => [k, null])),
    },
    army: [{ id: 'army-1', kind: 'role', type: 'melee', age: 0, count: 12, rank: 0, xp: 0 }, { id: 'army-2', kind: 'role', type: 'ranged', age: 0, count: 8, rank: 0, xp: 0 }],
    towers: [{ id: 'tower-1', fam: 'arrow', tier: 0, rank: 0, xp: 0 }, { id: 'tower-2', fam: 'slow', tier: 0, rank: 0, xp: 0 }],
    inventory: [],
    campaign: { cleared: 0 },
    war: { duelOffer: null },
    story: { rival: null, rivalStats: { encounters: 0, defeated: 0, wounds: 0 }, flags: {}, chapter: 0, choices: [], futureSeen: false, milestones: {}, milestonePaid: {} },
    quests: Object.fromEntries(data.QUEST_TEMPLATES.map(quest => [quest.id, { claimed: false }])),
    tutorial: { step: 0, skipped: false },
    settings: { music: .6, sfx: .8, reducedMotion: false }, weather: 'clear', adventure: null, battle: null, defense: null, dwelling: null, dwellingHistory: [],
    practice: { challenges: {} },
    settledTransactions: {}
  };
  validate(state, data); return state;
}
const PRIMARIES = ['atk', 'def', 'pow', 'kno'];
function bag(value) {
  return value && PRIMARIES.every(key => Number.isInteger(value[key]) && value[key] >= 0) && Object.keys(value).length === 4;
}
export function validate(s, data) {
  if (s?.schema !== SCHEMA) throw new Error('Unsupported save schema');
  if (!adventureWorldIds.has(s.adventureWorldId)) throw new Error('Invalid Adventure world');
  if (!Number.isInteger(s.age) || s.age < 0 || s.age > 7 || !Number.isFinite(s.clock) || s.clock < 0 || !Number.isInteger(s.revision) || s.revision < 0) throw new Error('Invalid age/clock/revision');
  if (!Number.isInteger(s.day) || s.day < 1 || !Number.isInteger(s.rngState) || s.rngState < 0 || s.rngState > 0xffffffff) throw new Error('Invalid day or random state');
  if (s.weather != null && !data.WEATHER[s.weather]) throw new Error('Invalid weather');
  if (resources.some(k => !Number.isFinite(s.resources?.[k]) || s.resources[k] < 0) || Object.keys(s.resources).length !== 4) throw new Error('Invalid campaign resources');
  const siteIds = new Set(contract.geometry.kingdom.sites.map(site => site.id));
  if (!Array.isArray(s.plots) || s.plots.length !== 18 || new Set(s.plots.map(p => p.id)).size !== 18) throw new Error('Invalid campaign sites');
  for (const p of s.plots) if (!siteIds.has(p.id) || !Number.isInteger(p.level) || p.level < 0 || (p.type && !data.BUILDINGS[p.type]) || (p.type === null && p.level !== 0)) throw new Error('Invalid plot');
  const hall = s.plots.find(p => p.id === 'townhall');
  if (!hall || hall.type !== 'townhall' || hall.level < 1 || s.plots.some(p => p.id !== 'townhall' && (p.type === 'townhall' || p.type === 'walls'))) throw new Error('Invalid hall/perimeter');
  for (const type of unique) if (s.plots.filter(p => p.type === type).length > 1) throw new Error('Duplicate unique facility');
  if (!Number.isInteger(s.walls?.level) || s.walls.level < 0 || !Array.isArray(s.buildJobs) || !s.settledTransactions || typeof s.settledTransactions !== 'object') throw new Error('Invalid jobs/perimeter');
  const jobs = new Set();
  for (const j of s.buildJobs) {
    const wallsOk = j.plotId === 'walls' && j.type === 'walls' && j.targetLevel === s.walls.level + 1;
    const plotOk = j.plotId !== 'walls' && s.plots.some(p => p.id === j.plotId && p.type === j.type && j.targetLevel === p.level + 1);
    if (jobs.has(j.plotId) || typeof j.id !== 'string' || !j.id || !data.BUILDINGS[j.type] || !Number.isFinite(j.completesAt) || j.completesAt < 0 || !Number.isInteger(j.targetLevel) || j.targetLevel < 1 || !(wallsOk || plotOk)) throw new Error('Invalid construction job');
    jobs.add(j.plotId);
  }
  const hero = s.hero;
  if (!data.CLASSES[hero?.class] || !Number.isInteger(hero.level) || hero.level < 1 || !Number.isFinite(hero.xp) || hero.xp < 0 || !Number.isInteger(hero.points) || hero.points < 0 || !bag(hero.growth) || !bag(hero.bonus)) throw new Error('Invalid hero');
  if (Object.hasOwn(hero, 'name') && (typeof hero.name !== 'string' || hero.name.length < 1 || hero.name.length > 24 || /[\u0000-\u001f\u007f<>]/.test(hero.name))) throw new Error('Invalid hero name');
  if (Object.hasOwn(hero, 'banner') && !HERO_BANNERS.includes(hero.banner)) throw new Error('Invalid hero banner');
  if (Object.hasOwn(s, 'originalSpellLearning') && typeof s.originalSpellLearning !== 'boolean') throw new Error('Invalid spell learning mode');
  if (Object.hasOwn(hero, 'spells')) {
    if (!Array.isArray(hero.spells) || new Set(hero.spells).size !== hero.spells.length || hero.spells.some(id => !data.SPELLS[id])) {
      throw new Error('Invalid hero spells');
    }
  }
  if (s.originalSpellLearning === true && (!Array.isArray(hero.spells) || hero.spells.length < 1)) throw new Error('Invalid hero spells');
  if (Object.hasOwn(hero, 'spellOffer') && hero.spellOffer != null) {
    const so = hero.spellOffer;
    if (typeof so !== 'object' || Array.isArray(so) || !data.SPELLS[so.spellId] || typeof so.claimed !== 'boolean') {
      throw new Error('Invalid spell offer');
    }
  }
  if (Object.hasOwn(hero, 'shrineBonus') && !bag(hero.shrineBonus)) throw new Error('Invalid shrine bonus');
  const gained = PRIMARIES.reduce((sum, key) => sum + hero.growth[key], 0);
  const bought = PRIMARIES.reduce((sum, key) => sum + hero.bonus[key], 0);
  if (gained !== hero.level - 1 || bought + hero.points !== hero.level - 1) throw new Error('Invalid hero progression');
  if (!Number.isFinite(hero.mana) || hero.mana < 0 || hero.mana > manaMax(s, data)) throw new Error('Invalid mana');
  if (SKILL_IDS.some(k => !Number.isInteger(hero.skills?.[k]) || hero.skills[k] < 0 || hero.skills[k] > 3) || Object.keys(hero.skills).length !== SKILL_IDS.length) throw new Error('Invalid skills');
  if (!Array.isArray(hero.offers)) throw new Error('Invalid skill offer');
  for (const offer of hero.offers) {
    if (!Number.isInteger(offer.level) || !Array.isArray(offer.choices) || offer.choices.length < 1 || offer.choices.length > 2 || new Set(offer.choices).size !== offer.choices.length || offer.choices.some(id => !SKILL_IDS.includes(id))) throw new Error('Invalid skill offer');
    if (offer.regionId != null && !adventureWorldIds.has(offer.regionId)) throw new Error('Invalid skill offer region');
    const validSite = offer.siteId === 'shrine' || (offer.regionId && offer.siteId === `${offer.regionId}:shrine`);
    if (offer.source != null && (offer.source !== 'adventure-shrine' || !validSite)) throw new Error('Invalid skill offer source');
    if (offer.source === 'adventure-shrine') {
      const targetAdventure = offer.regionId
        ? (s.adventureWorldId === offer.regionId ? s.adventure : s.adventureRegions?.[offer.regionId])
        : s.adventure;
      if (!targetAdventure
        || (targetAdventure.claimedSites.includes('shrine') && !offer.chosen && !offer.declined)
        || ((offer.chosen || offer.declined) && !targetAdventure.claimedSites.includes('shrine'))) {
        throw new Error('Invalid shrine offer state');
      }
    }
  }
  if (GEAR_SLOTS.some(slot => !(slot in hero.equip))) throw new Error('Invalid equipment slots');
  for (const slot of GEAR_SLOTS) {
    const item = hero.equip[slot];
    if (item && (!validItem(item, data) || item.slot !== slot)) throw new Error('Invalid equipment slot');
  }
  if (!Array.isArray(s.inventory) || !Array.isArray(s.army) || !Array.isArray(s.towers)) throw new Error('Invalid campaign collections');
  for (const item of s.inventory) if (!validItem(item, data)) throw new Error('Invalid item');
  const equipped = Object.values(hero.equip).filter(Boolean);
  const artifactIds = equipped.filter(item => item.kind === 'artifact').map(item => item.artifactId);
  if (new Set(artifactIds).size !== artifactIds.length) throw new Error('Duplicate artifact');
  for (const stack of s.army) {
    if (!['role', 'creature'].includes(stack.kind) || !Number.isInteger(stack.age) || stack.age < 0 || stack.age > 7 || !Number.isInteger(stack.count) || stack.count < 1 || !Number.isInteger(stack.rank) || stack.rank < 0 || stack.rank > 4 || !Number.isFinite(stack.xp) || stack.xp < 0 || stack.rank !== rankForXp(stack.xp)) throw new Error('Invalid army stack');
    if (stack.kind === 'role' && !data.ROLES[stack.type]) throw new Error('Invalid army role');
    if (stack.kind === 'creature' && !data.CREATURES[stack.type]) throw new Error('Invalid creature');
  }
  if (s.army.length > 2 + (s.plots.find(p => p.type === 'barracks')?.level ?? 0)) throw new Error('Army capacity');
  for (const tower of s.towers) {
    if (!data.TOWERS[tower.fam] || !Number.isInteger(tower.tier) || tower.tier < 0 || tower.tier > 7 || !Number.isInteger(tower.rank) || tower.rank < 0 || tower.rank > 4 || !Number.isFinite(tower.xp) || tower.xp < 0 || tower.rank !== rankForXp(tower.xp)) throw new Error('Invalid tower');
  }
  if (s.adventure != null) validateAdventureRegion(s, s.adventureWorldId, s.adventure, data, true);
  if (s.adventureRegions != null) {
    if (typeof s.adventureRegions !== 'object' || Array.isArray(s.adventureRegions)) throw new Error('Invalid adventure regions');
    for (const [regionId, regionState] of Object.entries(s.adventureRegions)) {
      if (!adventureWorldIds.has(regionId)) throw new Error('Invalid region state');
      if (regionState?.geometryVersion !== ADVENTURE_GEOMETRY_VERSION) throw new Error('Invalid Adventure geometry version in region state');
      validateAdventureRegion(s, regionId, regionState, data);
    }
  }
  if (s.adventure != null && s.adventureRegions != null && Object.hasOwn(s.adventureRegions, s.adventureWorldId)) {
    if (hasAdventureRegionRewardConflict(s.adventure, s.adventureRegions[s.adventureWorldId])) {
      throw new Error('Conflicting active and archived region state');
    }
  }
  if (hero.shrineBonus && (hero.shrineBonus.atk !== 0 || hero.shrineBonus.def !== 0 || hero.shrineBonus.pow !== 0
    || hero.shrineBonus.kno !== claimedKnowledge(s))) throw new Error('Invalid shrine bonus sources');
  if (s.dwelling != null) {
    const offer = s.dwelling;
    if (typeof offer.type !== 'string' || !data.CREATURES[offer.type] || !Number.isInteger(offer.count) || offer.count < 1 || typeof offer.multiplier !== 'number' || typeof offer.claimed !== 'boolean') throw new Error('Invalid dwelling');
    if (offer.regionId != null && !adventureWorldIds.has(offer.regionId)) throw new Error('Invalid dwelling region');
    if (!dwellingPool(data, s.age).includes(offer.type)) throw new Error('Invalid dwelling tier');
  }
  if (s.dwellingHistory != null) {
    if (!Array.isArray(s.dwellingHistory)) throw new Error('Invalid dwelling history');
    const historyIds = new Set();
    for (const row of s.dwellingHistory) {
      if (!row || typeof row.id !== 'string' || !row.id || historyIds.has(row.id) || row.siteId !== 'dwelling') throw new Error('Invalid dwelling history');
      historyIds.add(row.id);
      if (!data.CREATURES[row.type] || typeof row.claimed !== 'boolean' || !Number.isInteger(row.count) || row.count < 1 || typeof row.multiplier !== 'number' || row.multiplier <= 0) throw new Error('Invalid dwelling history');
    }
    const logical = new Set();
    for (const row of s.dwellingHistory) {
      const key = `${row.siteId}:${row.type}`;
      if (logical.has(key)) throw new Error('Invalid dwelling history');
      logical.add(key);
    }
    if (s.dwelling) {
      const row = s.dwellingHistory.find(item => item.type === s.dwelling.type && item.siteId === 'dwelling');
      if (!row || row.id !== s.dwelling.id || row.count !== s.dwelling.count || row.multiplier !== s.dwelling.multiplier || row.claimed !== s.dwelling.claimed) throw new Error('Invalid dwelling history');
    }
  }
  if (s.practice != null) {
    const challenges = s.practice.challenges;
    if (!challenges || typeof challenges !== 'object' || Array.isArray(challenges)) throw new Error('Invalid practice record');
    for (const [key, row] of Object.entries(challenges)) {
      if (!key || !row || !['p', 'e', 'none', 'retreat'].includes(row.winner)) throw new Error('Invalid practice record');
    }
  }
  if (!s.settings || typeof s.settings.reducedMotion !== 'boolean' || !Number.isFinite(s.settings.music) || !Number.isFinite(s.settings.sfx) || s.settings.music < 0 || s.settings.music > 1 || s.settings.sfx < 0 || s.settings.sfx > 1) throw new Error('Invalid settings');
  if (!s.story || typeof s.story.flags !== 'object' || Array.isArray(s.story.flags) || !s.tutorial || !Number.isInteger(s.tutorial.step) || s.tutorial.step < 0 || typeof s.tutorial.skipped !== 'boolean') throw new Error('Invalid campaign progress');
  for (const [key, value] of Object.entries(s.story.flags)) {
    if (key.startsWith('cleared:') && value !== true) throw new Error('Invalid battle record');
  }
  if (!Number.isInteger(s.story.chapter) || s.story.chapter < 0 || s.story.chapter > data.STORY.length || !Array.isArray(s.story.choices) || s.story.choices.length !== s.story.chapter || typeof s.story.futureSeen !== 'boolean') throw new Error('Invalid story');
  for (let index = 0; index < s.story.chapter; index++) {
    if (!data.STORY[index].ch.some(choice => choice.flag === s.story.choices[index])) throw new Error('Invalid story choice');
  }
  if (s.story.futureSeen && (s.story.chapter < data.STORY.length || s.age < 7)) throw new Error('Invalid future conclusion');
  if (!s.story.milestones || typeof s.story.milestones !== 'object' || Array.isArray(s.story.milestones)) throw new Error('Invalid milestone');
  for (const [age, claimed] of Object.entries(s.story.milestones)) {
    const index = Number(age);
    if (!Number.isInteger(index) || index < 0 || index > 7 || claimed !== true || String(index) !== age) throw new Error('Invalid milestone');
  }
  if (Object.hasOwn(s.story, 'milestonePaid')) {
    if (!s.story.milestonePaid || typeof s.story.milestonePaid !== 'object' || Array.isArray(s.story.milestonePaid)) throw new Error('Invalid milestone payment record');
    for (const [age, paid] of Object.entries(s.story.milestonePaid)) {
      const index = Number(age);
      if (!Number.isInteger(index) || index < 0 || index > 7 || paid !== true || String(index) !== age || s.story.milestones[age] !== true) {
        throw new Error('Invalid milestone payment record');
      }
    }
  }
  if (Object.hasOwn(s, 'campaign')) {
    if (!s.campaign || typeof s.campaign !== 'object' || Array.isArray(s.campaign) || !Number.isInteger(s.campaign.cleared) || s.campaign.cleared < 0) {
      throw new Error('Invalid campaign record');
    }
  }
  if (Object.hasOwn(s, 'war')) {
    if (!s.war || typeof s.war !== 'object' || Array.isArray(s.war)) throw new Error('Invalid war state');
    if (s.war.duelOffer != null && (!validEncounterPack(s.war.duelOffer, data) || !Number.isFinite(s.war.duelOffer.power) || s.war.duelOffer.power <= 0)) {
      throw new Error('Invalid duel offer');
    }
    if (s.war.duelOffer?.spoilsApplied != null && typeof s.war.duelOffer.spoilsApplied !== 'boolean') {
      throw new Error('Invalid duel offer');
    }
    for (const key of ['baseReward', 'reward']) {
      const rew = s.war.duelOffer?.[key];
      if (rew != null && (typeof rew !== 'object' || Array.isArray(rew) || Object.entries(rew).some(([k, v]) => !resources.includes(k) || !Number.isInteger(v) || v < 0))) {
        throw new Error('Invalid duel offer');
      }
    }
  }
  const questIds = data.QUEST_TEMPLATES.map(quest => quest.id);
  if (!s.quests || Object.keys(s.quests).length !== questIds.length || questIds.some(id => typeof s.quests[id]?.claimed !== 'boolean')) throw new Error('Invalid quests');
  if (s.story?.rival != null && !RIVALS.includes(s.story.rival)) throw new Error('Invalid rival');
  if (Object.hasOwn(s.story, 'rivalStats')) {
    const rs = s.story.rivalStats;
    if (!rs || typeof rs !== 'object' || Array.isArray(rs) || !Number.isInteger(rs.encounters) || rs.encounters < 0 || !Number.isInteger(rs.defeated) || rs.defeated < 0 || !Number.isInteger(rs.wounds) || rs.wounds < 0) {
      throw new Error('Invalid rival stats');
    }
  }
  validateBattle(s.battle);
  validateDefense(s.defense);
  if (s.defense) {
    if (s.defense.practice === 'skirmish') {
      if (s.defense.adventureOrigin != null || s.defense.extensions > 0 || !s.defense.id.startsWith('skirmish-') || s.defense.heroMana == null || s.defense.heroMaxMana == null) {
        throw new Error('Forged skirmish defense');
      }
    } else {
      if (s.defense.id.startsWith('skirmish-') || s.defense.heroMana != null || s.defense.heroMaxMana != null) {
        throw new Error('Forged defense practice');
      }
      if (s.defense.practice === 'siege' && s.defense.id.startsWith('endless-')) throw new Error('Forged defense practice');
      if (s.defense.practice === 'endless' && s.defense.id.startsWith('siege-')) throw new Error('Forged defense practice');
    }
    const owned = new Map(s.towers.map(tower => [tower.id, tower.fam]));
    if (s.defense.towers.length !== owned.size || s.defense.towers.some(tower => owned.get(tower.id) !== tower.fam)) throw new Error('Defense towers are not the owned set');
    if (s.defense.adventureOrigin != null) {
      const origin = s.defense.adventureOrigin;
      const site = getRegionDefinition(origin?.worldId)?.settlement;
      if (origin?.worldId !== s.adventureWorldId || origin?.siteId !== 'town' || !site?.hostile) throw new Error('Invalid defense adventure origin');
      if (typeof origin !== 'object' || !origin || !adventureWorldIds.has(origin.worldId)
        || !Array.isArray(origin.cell) || origin.cell.length !== 2 || !origin.cell.every(Number.isInteger)
        || typeof origin.siteId !== 'string' || !origin.siteId) {
        throw new Error('Invalid defense adventure origin');
      }
    }
  }
  const ids = [hero.id, ...s.army.map(a => a.id), ...s.towers.map(t => t.id), ...s.inventory.map(i => i.id), ...equipped.map(i => i.id), ...s.buildJobs.map(j => j.id)];
  if (ids.some(id => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length) throw new Error('Invalid campaign entity identity');
  return true;
}
function passEnemyTurns(battle) {
  let next = battle;
  let guard = 0;
  while (next?.status === 'ACTIVE' && guard < 128) {
    const id = activeStackId(next);
    const stack = next.stacks.find(item => item.id === id);
    if (!stack || stack.side !== 'e') break;
    next = autoStep(next);
    guard += 1;
  }
  return next;
}
function levelOf(s, type) {
  if (type === 'walls') return s.walls.level;
  return s.plots.find(p => p.type === type)?.level ?? 0;
}
function armyCapacity(s) { return 2 + levelOf(s, 'barracks'); }
function towerCapacity(s) { return 2 + levelOf(s, 'workshop'); }
function sanitizeHeroName(raw) {
  if (typeof raw !== 'string') throw new Error('Invalid hero name');
  if (/[\u0000-\u001f\u007f<>]/.test(raw)) throw new Error('Invalid hero name');
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length > 24) throw new Error('Invalid hero name');
  return cleaned;
}
function cacheExtra(flags = {}, resource, amount) {
  let extra = 0;
  if (flags.independent && (resource === 'stone' || resource === 'wood')) extra += Math.round(amount * 0.25);
  if (flags.industry && resource === 'gold') extra += Math.round(amount * 0.2);
  if (flags.green && resource === 'food') extra += Math.round(amount * 0.25);
  return extra;
}
function treasureExtra(flags = {}, gold) {
  let extra = 0;
  if (flags.conqueror) extra += Math.round(gold * 0.2);
  if (flags.crown) extra += Math.round(gold * 0.15);
  if (flags.ruthless) extra += Math.round(gold * 0.1);
  return extra;
}
function withSpoils(flags = {}, reward = {}) {
  const out = { ...reward };
  if (flags.conqueror && out.gold) out.gold = Math.round(out.gold * 1.2);
  if (flags.industry && out.gold) out.gold = Math.round(out.gold * 1.1);
  if (flags.green && out.food) out.food = Math.round(out.food * 1.2);
  if (flags.gunline && out.gold) out.gold += 40;
  if (flags.defender && out.stone) out.stone = Math.round(out.stone * 1.15);
  return out;
}
function townResupply(flags = {}) {
  const resupply = { gold: 60 };
  if (flags.generous) resupply.food = (resupply.food || 0) + 50;
  if (flags.ruthless) resupply.gold += 30;
  if (flags.independent) resupply.stone = (resupply.stone || 0) + 30;
  if (flags.defender) resupply.stone = (resupply.stone || 0) + 40;
  if (flags.conqueror) resupply.gold += 40;
  if (flags.council) resupply.food = (resupply.food || 0) + 40;
  if (flags.crown) resupply.gold += 50;
  if (flags.gunline) resupply.gold += 40;
  if (flags.cautious) resupply.stone = (resupply.stone || 0) + 50;
  if (flags.industry) resupply.gold += 80;
  if (flags.green) resupply.food = (resupply.food || 0) + 80;
  return resupply;
}
function refugeeTerms(flags = {}) {
  if (flags.generous && flags.ruthless) return { feedFood: 100, feedXp: 120, join: 3, conscript: 6 };
  if (flags.generous) return { feedFood: 80, feedXp: 150, join: 5, conscript: 5 };
  if (flags.ruthless) return { feedFood: 120, feedXp: 80, join: 0, conscript: 8 };
  return { feedFood: 120, feedXp: 120, join: 0, conscript: 5 };
}
const STORY_FLAG_ORDER = [
  'generous', 'ruthless', 'creature',
  'indebted', 'independent',
  'defender', 'conqueror',
  'council', 'crown',
  'gunline', 'cautious',
  'industry', 'green', 'final',
];
const STORY_ECHOES = {
  1: {
    generous: 'The strangers who ate at your first fire work the bellows now. They ask what the trader’s terms will cost their children.',
    ruthless: 'Nobody in the smelter-yard asks about the flint. They watch the trader’s hands, and yours.',
    creature: 'A tamed beast sleeps against the furnace mouth. The trader pretends not to see it.',
  },
  2: {
    generous: 'Scouts say the three valleys still set a place for you at the fire.',
    ruthless: 'The warlords already use your name as a warning. The maps came with a cost.',
    indebted: 'The downriver debt is already a rumor in the passes.',
    independent: 'The ore in your own hills is why these maps matter.',
    creature: 'Wild things already screen your flanks. The warlords have noticed.',
  },
  3: {
    generous: 'The old families remember the fire. They will sit, if you let them.',
    ruthless: 'The captains remember the flint. They will not vote against a throne.',
    defender: 'The passes you walled are why they call you sovereign now.',
    conqueror: 'The warlord’s valley still answers to your banner. The old families have noticed.',
    creature: 'Beasts keep the gate. A council would have to look them in the eye.',
  },
  4: {
    council: 'The council will want a vote on the jar. They will take a season to have it.',
    crown: 'No one will vote on the jar. They wait on you.',
    defender: 'Walls that took a century to raise now have a countdown on them — including yours.',
    conqueror: 'Powder for the next march. The nearest banner will hear it first.',
  },
  5: {
    gunline: 'Thunder already speaks from your towers. Rail is the next voice.',
    cautious: 'You buried one recipe. The furnaces are asking for another.',
    council: 'The council wants the valleys spared and the rail laid. Both, they say.',
    crown: 'The screen is not built yet, but the chair at the end of it is already yours.',
  },
  6: {
    industry: 'The furnaces never cooled. The last banner is a light on the glass.',
    green: 'You spared the valleys. The last banner did not.',
    generous: 'From a cave mouth to a screen, they still tell the story of the fire.',
    ruthless: 'From a cave mouth to a screen, they still tell the story of the flint.',
  },
};
export function chapterEchoes(chapterIndex, flags = {}) {
  const table = STORY_ECHOES[chapterIndex];
  if (!table) return '';
  return STORY_FLAG_ORDER.filter(k => flags[k] && table[k]).map(k => table[k]).join('\n\n');
}
export function resolveChapterText(state, data, chapterIndex = state?.story?.chapter) {
  const chapter = data?.STORY?.[chapterIndex];
  if (!chapter) return '';
  let base = chapter.d || '';
  if (chapterIndex === 3) {
    const rival = typeof state?.story?.rival === 'string' && state.story.rival.trim()
      ? state.story.rival.trim()
      : 'High Council Envoy';
    const commander = typeof state?.hero?.name === 'string' && state.hero.name.trim()
      ? state.hero.name.trim()
      : 'Commander';
    base = base
      .replace(/^Varek Iron-Eye(?=:)/, rival)
      .replace(/\bArn\b/g, commander);
  }
  const echo = chapterEchoes(chapterIndex, state?.story?.flags || {});
  return echo ? `${base}\n\n${echo}` : base;
}
function eligibleUnknownSpells(state, data) {
  const maxLv = 1 + (state.hero?.skills?.wisdom ?? 0);
  const known = new Set(Array.isArray(state.hero?.spells) ? state.hero.spells : []);
  return Object.keys(data.SPELLS).filter(id => data.SPELLS[id].lv <= maxLv && !known.has(id));
}
function ensureSpellOffer(state, data) {
  if (state.originalSpellLearning !== true) return null;
  const eligible = eligibleUnknownSpells(state, data);
  if (state.hero.spellOffer && !state.hero.spellOffer.claimed) {
    if (eligible.includes(state.hero.spellOffer.spellId)) return state.hero.spellOffer;
  }
  if (!eligible.length) {
    state.hero.spellOffer = null;
    return null;
  }
  const spellId = eligible[hashInt(`${state.seed}:spell:${state.day}:${(state.hero.spells || []).join(',')}`, eligible.length)];
  state.hero.spellOffer = { spellId, cost: { gold: 200 }, claimed: false };
  return state.hero.spellOffer;
}
function ensureRegionSiteEvent(state, data) {
  if (!state.adventure || state.adventure.atTown) throw new Error('Not traveling');
  if (state.adventure.siteEvent) return state.adventure.siteEvent;
  const kinds = state.originalSpellLearning === true
    ? ['smith', 'refugees', 'witch', 'battlefield', 'treasure']
    : ['smith', 'refugees', 'battlefield', 'treasure'];
  const kind = kinds[hashInt(`${state.seed}:${state.adventureWorldId}:site-event`, kinds.length)];
  const salvageSlot = GEAR_SLOTS[hashInt(`${state.seed}:${state.adventureWorldId}:salvage-slot`, GEAR_SLOTS.length)];
  const offer = kind === 'witch' ? ensureSpellOffer(state, data) : null;
  let treasureFields = {};
  if (kind === 'treasure') {
    const rawGold = 150 + hashInt(`${state.seed}:${state.adventureWorldId}:treasure-gold`, 251);
    const base = Math.round(rawGold * (1 + (state.age || 0) * 0.6));
    const bonus = treasureExtra(state.story?.flags || {}, base);
    const gearSlot = GEAR_SLOTS[hashInt(`${state.seed}:${state.adventureWorldId}:treasure-slot`, GEAR_SLOTS.length)];
    const gearQuality = hashInt(`${state.seed}:${state.adventureWorldId}:treasure-qual`, 100) < 30 ? 2 : 1;
    const artifactRoll = hashInt(`${state.seed}:${state.adventureWorldId}:treasure-art-roll`, 100);
    const artifactIds = Object.keys(data.ARTIFACTS || {});
    const treasureArtifactId = artifactRoll < 30 && artifactIds.length
      ? artifactIds[hashInt(`${state.seed}:${state.adventureWorldId}:treasure-art-id`, artifactIds.length)]
      : null;
    treasureFields = {
      treasureGold: base + bonus,
      treasureBreakdown: { base, bonus, total: base + bonus },
      treasureGear: { kind: 'gear', slot: gearSlot, age: state.age || 0, quality: gearQuality },
      ...(treasureArtifactId ? { treasureArtifactId } : {}),
    };
  }
  state.adventure.siteEvent = {
    kind,
    resolved: false,
    choice: null,
    salvageSlot,
    ...(offer?.spellId ? { spellId: offer.spellId } : {}),
    ...treasureFields,
  };
  return state.adventure.siteEvent;
}
export function previewRegionSiteEvent(state, data) {
  const copy = structuredClone(state);
  return ensureRegionSiteEvent(copy, data);
}
function ensureDuelOffer(state, data) {
  if (!state.war || typeof state.war !== 'object') state.war = { duelOffer: null };
  if (!state.war.duelOffer) {
    const offer = previewDuelPack(state, data, { seed: state.rngState });
    const baseReward = { ...offer.reward };
    const finalReward = withSpoils(state.story?.flags || {}, baseReward);
    offer.baseReward = baseReward;
    offer.reward = finalReward;
    offer.spoilsApplied = true;
    state.war.duelOffer = offer;
  }
  return state.war.duelOffer;
}
function dwellingSite(state) { return adventureGeometry(state.adventureWorldId, state.seed).sites.find(site => site.id === 'dwelling'); }
function ensureDwellingHistory(s) {
  if (Array.isArray(s.dwellingHistory)) return;
  s.dwellingHistory = [];
  const seen = new Set();
  if (s.dwelling) {
    seen.add(s.dwelling.type);
    s.dwellingHistory.push({
      id: s.dwelling.id || `dwelling:dwelling:${s.dwelling.type}`,
      siteId: 'dwelling',
      type: s.dwelling.type,
      count: s.dwelling.count,
      multiplier: s.dwelling.multiplier,
      claimed: s.dwelling.claimed === true,
      migrated: true,
    });
  }
  for (const stack of s.army) {
    if (stack.kind !== 'creature' || seen.has(stack.type)) continue;
    seen.add(stack.type);
    s.dwellingHistory.push({ id: `dwelling:dwelling:${stack.type}`, siteId: 'dwelling', type: stack.type, count: stack.count, multiplier: 1, claimed: true, migrated: true });
  }
}
function atDwelling(s) {
  const site = dwellingSite(s);
  if (!site || !s.adventure || s.adventure.atTown) return false;
  return s.adventure.x === site.approach[0] && s.adventure.y === site.approach[1];
}
const SITE_EVENT_IDS = ['ruin', 'mill', 'outpost-fort', 'shrine', 'dwelling'];
function atAdventureSite(s, siteId) {
  const site = adventureGeometry(s.adventureWorldId, s.seed).sites.find(row => row.id === siteId);
  return Boolean(site && s.adventure && !s.adventure.atTown
    && s.adventure.x === site.approach[0] && s.adventure.y === site.approach[1]);
}
function atAnySiteEvent(s) {
  if (!s.adventure || s.adventure.atTown) return null;
  return SITE_EVENT_IDS.find(id => atAdventureSite(s, id)) || null;
}
function pay(s, payment) {
  if (Object.entries(payment).some(([k, n]) => !Number.isFinite(n) || n < 0 || s.resources[k] < n)) throw new Error('Not enough resources');
  for (const [k, n] of Object.entries(payment)) s.resources[k] -= n;
}
function gain(s, payment) { for (const [k, n] of Object.entries(payment)) s.resources[k] += n; }
function missing(owner, key) {
  // Legacy migration fills only genuinely absent properties. Present null/wrong-type stays for validation.
  return owner == null || !Object.prototype.hasOwnProperty.call(owner, key);
}
function buildAdventureCacheOfferDetails(state) {
  const anchors = adventureGeometry(state.adventureWorldId, state.seed).anchors;
  const flags = state.story?.flags || {};
  const offers = {};
  const breakdown = {};
  for (const id of resources.filter(key => Object.hasOwn(anchors, key))) {
    let hash = 2166136261;
    const source = `${state.seed}:${state.adventureWorldId}:${id}`;
    for (let index = 0; index < source.length; index += 1) hash = Math.imul(hash ^ source.charCodeAt(index), 16777619);
    const rawBase = ({ food: 110, wood: 130, stone: 100, gold: 210 })[id] + ((hash >>> 0) % 41);
    const base = Math.round(rawBase * (1 + state.age * 0.3));
    const bonus = cacheExtra(flags, id, base);
    const total = base + bonus;
    offers[id] = total;
    breakdown[id] = { base, bonus, total };
  }
  return { offers, breakdown };
}
function makeAdventureCacheOffers(state) {
  return buildAdventureCacheOfferDetails(state).offers;
}
function makeAdventureSiteOffers(cacheOffers) {
  return { ruinXp: 90, millFood: cacheOffers.food, mineGold: cacheOffers.gold };
}
export function hashUnit(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return hash >>> 0;
}

export function hashInt(text, max) {
  if (!Number.isInteger(max) || max < 1) throw new Error('Invalid max range');
  return Math.floor(((hashUnit(text) >>> 0) / 4294967296) * max);
}

export function resolveGuardTier(geometry, cell, anchorId, worldId) {
  if (geometry?.guardTiers && anchorId && geometry.guardTiers[anchorId]) {
    return geometry.guardTiers[anchorId];
  }
  if (anchorId) {
    if (anchorId.includes('dragon') || anchorId.includes('boss') || anchorId.includes('exit')) return 7;
    if (anchorId.includes('tower') || anchorId.includes('keep')) return 6;
    if (anchorId.includes('pass') || anchorId.includes('chasm')) return 5;
    if (anchorId.includes('wilderness') || anchorId.includes('deep')) return 4;
    if (anchorId.includes('trail') || anchorId.includes('swamp')) return 3;
    if (anchorId.includes('ruin') || anchorId.includes('mine') || anchorId.includes('cache')) return 2;
    if (anchorId.includes('skirmish') || anchorId.includes('scout')) return 1;
  }
  const hero = geometry?.anchors?.hero?.map(Math.floor) || [8, 5];
  const dist = Math.abs(cell[0] - hero[0]) + Math.abs(cell[1] - hero[1]);
  const maxDist = Math.max(1, ((geometry?.cols || 16) + (geometry?.rows || 10)) * 0.75);
  const normalized = Math.min(1, Math.max(0, dist / maxDist));
  return Math.min(7, Math.max(1, Math.ceil(normalized * 7)));
}

export function deterministicGuardPack(state, data, worldId, guardKey, anchorId = null) {
  ensureNaturalEnemies(data);
  const geometry = adventureGeometry(worldId, state.seed);
  const cell = typeof guardKey === 'string' && guardKey.includes(',') ? guardKey.split(',').map(Number) : [0, 0];
  const tier = resolveGuardTier(geometry, cell, anchorId, worldId);
  const seedString = `encounter-pack:${state.seed}:${worldId}:${guardKey}:${state.age}:${tier}`;
  const fork = { rngState: hashUnit(seedString) || 1 };

  const enemiesTable = data.NATURAL_ENEMIES || naturalEnemies;
  const isBoss = tier === 7;

  let candidates = Object.keys(enemiesTable).filter(id => {
    const entry = enemiesTable[id];
    return entry.t === tier && (!entry.biomes || entry.biomes.includes(worldId));
  });
  if (!candidates.length) {
    candidates = Object.keys(enemiesTable).filter(id => enemiesTable[id].t === tier);
  }
  if (!candidates.length) {
    return makePack(fork, data, state.age, { boss: isBoss, row: tier * 2 });
  }

  const drawLocalInt = (max) => {
    fork.rngState = (Math.imul(fork.rngState, 1664525) + 1013904223) >>> 0;
    return Math.floor((fork.rngState / 4294967296) * max);
  };

  const stackCount = isBoss ? 3 + drawLocalInt(2) : (tier === 1 ? 2 : tier === 2 ? 2 + drawLocalInt(2) : 3 + drawLocalInt(2));
  const powerMultiplier = (1 + 0.22 * tier) * (isBoss ? 2.2 : 1.0) * (1 + 0.3 * state.age);
  const stacks = [];

  for (let i = 0; i < stackCount; i++) {
    let type = candidates[drawLocalInt(candidates.length)];
    if (isBoss && i === 0) {
      const dragons = Object.keys(enemiesTable).filter(id => enemiesTable[id].t === 7 && (!enemiesTable[id].biomes || enemiesTable[id].biomes.includes(worldId)));
      type = dragons.length ? dragons[0] : 'dragon-red';
    }
    const def = enemiesTable[type] || data.CREATURES[type];
    const enemyTier = def?.t || tier;
    const tierScale = tier === 1 ? 11 : 28;
    const baseHeads = Math.max(1, Math.round((tierScale / (1 + 0.8 * enemyTier)) * powerMultiplier * (isBoss && i === 0 ? 0.35 : tier === 1 ? 1.0 : 0.8)));
    const heads = Math.max(isBoss && i === 0 ? 1 : 2, baseHeads);
    const rank = Math.min(4, Math.floor(tier / 2));
    stacks.push({
      id: `stack-${i}`,
      kind: 'creature',
      type,
      age: state.age,
      rank,
      count: heads,
      maxCount: heads,
    });
  }

  const difficulties = [0.8, 1.0, 1.4, 1.8, 2.3, 3.0, 4.5];
  return {
    id: `pack-${worldId}-${guardKey}`,
    tier,
    difficulty: difficulties[tier - 1] || 1.0,
    boss: isBoss,
    stacks,
    power: powerMultiplier,
  };
}

function ensureAdventureEncounterPacks(state, data, worldId, adventure) {
  if (!state || !data || !adventure || !adventureWorldIds.has(worldId)) return;
  ensureNaturalEnemies(data);
  const geometry = adventureGeometry(worldId, state.seed);
  if (!adventure.encounterPacks || typeof adventure.encounterPacks !== 'object' || Array.isArray(adventure.encounterPacks)) {
    adventure.encounterPacks = {};
  }
  for (const row of currentGuardCells(geometry)) {
    if (adventure.encounterPacks[row.key]) continue;
    adventure.encounterPacks[row.key] = deterministicGuardPack(state, data, worldId, row.key, row.id);
  }
}
export function adventureLeadCreature(state, geometry, guardId) {
  const cell = geometry?.anchors?.[guardId];
  if (!Array.isArray(cell)) return null;
  const pack = state?.adventure?.encounterPacks?.[`${Math.floor(cell[0])},${Math.floor(cell[1])}`];
  const stack = pack?.stacks?.find(item => item?.kind === 'creature') ?? pack?.stacks?.[0];
  return stack?.type ?? null;
}
export function adoptProgress(state, data) {
  // Fill recognized missing legacy fields only. A present malformed value stays for validation and must not reset history.
  if (missing(state, 'adventureWorldId')) state.adventureWorldId = DEFAULT_ADVENTURE_WORLD_ID;
  if (state.adventure && typeof state.adventure === 'object' && !Array.isArray(state.adventure)) {
    if (missing(state.adventure, 'cacheOffers')) {
      const built = buildAdventureCacheOfferDetails(state);
      state.adventure.cacheOffers = built.offers;
      state.adventure.cacheOfferBreakdown = built.breakdown;
      state.adventure.cacheOffersFrozen = true;
    }
    if (missing(state.adventure, 'collectedCaches')) state.adventure.collectedCaches = [];
    if (missing(state.adventure, 'siteOffers')) state.adventure.siteOffers = state.adventure.cacheOffers && typeof state.adventure.cacheOffers === 'object'
      ? makeAdventureSiteOffers(state.adventure.cacheOffers)
      : null;
    if (missing(state.adventure, 'claimedSites')) state.adventure.claimedSites = [];
    if (missing(state.adventure, 'capturedSettlements')) state.adventure.capturedSettlements = [];
    adoptSiteEvent(state.adventure.siteEvent, data, Number.isInteger(state.age) ? state.age : 7);
    migrateAdventureGeometry(state);
    ensureAdventureEncounterPacks(state, data, state.adventureWorldId, state.adventure);
  }
  if (missing(state, 'adventureRegions')) {
    state.adventureRegions = {};
    if (state.adventure) state.adventureRegions[state.adventureWorldId || DEFAULT_ADVENTURE_WORLD_ID] = structuredClone(state.adventure);
  } else if (state.adventureRegions && typeof state.adventureRegions === 'object' && !Array.isArray(state.adventureRegions)) {
    for (const [key, reg] of Object.entries(state.adventureRegions)) {
      if (reg && typeof reg === 'object' && !Array.isArray(reg)) {
        if (missing(reg, 'atTown')) reg.atTown = false;
        if (missing(reg, 'cacheOffers') && adventureWorldIds.has(key)) {
          const built = buildAdventureCacheOfferDetails({ ...state, adventureWorldId: key });
          reg.cacheOffers = built.offers;
          reg.cacheOfferBreakdown = built.breakdown;
          reg.cacheOffersFrozen = true;
        }
        if (missing(reg, 'siteOffers') && reg.cacheOffers) reg.siteOffers = makeAdventureSiteOffers(reg.cacheOffers);
        if (missing(reg, 'capturedSettlements')) reg.capturedSettlements = [];
        if (missing(reg, 'collectedCaches')) reg.collectedCaches = [];
        if (missing(reg, 'claimedSites')) reg.claimedSites = [];
        if (missing(reg, 'resolvedGuards')) reg.resolvedGuards = [];
        if (missing(reg, 'visited')) reg.visited = [];
        adoptSiteEvent(reg.siteEvent, data, Number.isInteger(state.age) ? state.age : 7);
        if (adventureWorldIds.has(key)) {
          if (key === state.adventureWorldId && state.adventure) {
            if (!hasAdventureRegionRewardConflict(state.adventure, reg)) state.adventureRegions[key] = structuredClone(state.adventure);
          } else {
            migrateSingleAdventureGeometry(reg, key, state.seed, null);
            ensureAdventureEncounterPacks(state, data, key, reg);
          }
        }
      }
    }
  }
  if (state.adventure) {
    if (!state.adventureRegions) state.adventureRegions = {};
    const activeWorldKey = state.adventureWorldId || DEFAULT_ADVENTURE_WORLD_ID;
    if (!Object.hasOwn(state.adventureRegions, activeWorldKey) || !hasAdventureRegionRewardConflict(state.adventure, state.adventureRegions[activeWorldKey])) {
      state.adventureRegions[activeWorldKey] = structuredClone(state.adventure);
    }
  }
  if (state.hero && typeof state.hero === 'object' && !Array.isArray(state.hero)) {
    if (missing(state.hero, 'name')) state.hero.name = 'Commander';
    if (missing(state.hero, 'banner')) state.hero.banner = 'crest-sun';
    if (missing(state.hero, 'shrineBonus')) state.hero.shrineBonus = { atk: 0, def: 0, pow: 0, kno: 0 };
  }
  if (state.hero && missing(state.hero, 'shrineGrantSources')) {
    const regions = { ...(state.adventureRegions || {}), ...(state.adventure ? { [state.adventureWorldId]: state.adventure } : {}) };
    const candidates = Object.keys(regions).filter(id => getRegionDefinition(id)?.shrine?.type === 'kno' && regions[id]?.claimedSites?.includes('shrine'));
    const earned = state.hero.shrineBonus?.kno ?? 0;
    if (!Number.isInteger(earned) || earned < 0 || earned > candidates.length) throw new Error('Invalid shrine bonus sources');
    // Older generic skill-shrine visits must not acquire a new Knowledge bonus.
    // Preserve only the already recorded amount, using completed eligible sites.
    state.hero.shrineGrantSources = candidates.slice(0, earned);
  }
  if (missing(state, 'campaign')) state.campaign = { cleared: 0 };
  if (missing(state, 'war')) state.war = { duelOffer: null };
  if (missing(state, 'story')) state.story = { flags: {} };
  if (!state.story || typeof state.story !== 'object' || Array.isArray(state.story)) return state;
  if (missing(state.story, 'flags')) state.story.flags = {};
  if (missing(state.story, 'chapter')) state.story.chapter = 0;
  if (missing(state.story, 'choices')) state.story.choices = [];
  if (missing(state.story, 'futureSeen')) state.story.futureSeen = false;
  if (missing(state.story, 'milestones')) state.story.milestones = {};
  if (missing(state.story, 'milestonePaid')) state.story.milestonePaid = {};
  if (missing(state.story, 'rivalStats')) state.story.rivalStats = { encounters: 0, defeated: 0, wounds: 0 };
  if (missing(state, 'quests')) state.quests = Object.fromEntries(data.QUEST_TEMPLATES.map(quest => [quest.id, { claimed: false }]));
  else if (state.quests && typeof state.quests === 'object' && !Array.isArray(state.quests)) {
    for (const quest of data.QUEST_TEMPLATES) if (missing(state.quests, quest.id)) state.quests[quest.id] = { claimed: false };
  }
  ensureDwellingHistory(state);
  adoptBattle(state.battle);
  adoptDefense(state.defense);
  return state;
}
export function stackTitle(stack, data) {
  ensureNaturalEnemies(data);
  if (stack.kind === 'creature') {
    const creature = data.NATURAL_ENEMIES?.[stack.type] || naturalEnemies[stack.type] || data.CREATURES[stack.type];
    if (!creature) throw new Error('Invalid creature');
    return `${creature.n}${creature.fly ? ' flyer' : ''} ×${stack.count} rank ${stack.rank}`;
  }
  const role = data.ROLES[stack.type];
  const name = role?.names?.[stack.age];
  if (!name) throw new Error('Invalid army role');
  return `${name} ×${stack.count} rank ${stack.rank}`;
}
const TUTORIAL_BUILD_STEPS = ['lumber', 'farm', 'quarry', 'barracks'];
function hasCompletedBuilding(s, type) {
  return s.plots.some(p => p.type === type && p.level >= 1);
}
function reconcileTutorialBuildSteps(s) {
  if (!s?.tutorial || s.tutorial.skipped) return;
  while (s.tutorial.step < TUTORIAL_BUILD_STEPS.length && hasCompletedBuilding(s, TUTORIAL_BUILD_STEPS[s.tutorial.step])) {
    s.tutorial.step += 1;
  }
}
function tutorial(s, input, defenseWasMeaningful = false) {
  if (s.tutorial.skipped || input.type === 'TUTORIAL_SKIP' || input.type === 'TUTORIAL_REVIEW') return;
  const building = input.payload?.building;
  const step = s.tutorial.step;
  if (step === 0 && input.type === 'BUILD' && building === 'lumber') s.tutorial.step = 1;
  else if (step === 1 && input.type === 'BUILD' && building === 'farm') s.tutorial.step = 2;
  else if (step === 2 && input.type === 'BUILD' && building === 'quarry') s.tutorial.step = 3;
  else if (step === 3 && input.type === 'BUILD' && building === 'barracks') s.tutorial.step = 4;
  else if (step === 4 && input.type === 'RECRUIT') s.tutorial.step = 5;
  else if (step === 5 && input.type === 'ENTER_ADVENTURE') s.tutorial.step = 6;
  else if (step === 6 && (
    input.type === 'START_DEPLOYED_BATTLE'
    || input.type === 'BATTLE'
    || input.type === 'SETTLE_BATTLE'
  )) {
    s.tutorial.step = 7;
  } else if (step === 7 && (
    input.type === 'BEGIN_DEFENSE_WAVE'
    || input.type === 'DEFENSE_CAST'
    || (input.type === 'DEFENSE' && (input.payload?.dt ?? 0) > 0)
    || (input.type === 'SETTLE_DEFENSE' && defenseWasMeaningful)
  )) {
    s.tutorial.step = 8;
  }
  reconcileTutorialBuildSteps(s);
}
export function futureConclusion(s, data) {
  const rival = s.story.rival ?? 'no named rival';
  const kept = Boolean(s.story.flags.green || s.story.flags.generous || s.story.flags.council || s.story.flags.cautious);
  const taken = Boolean(s.story.flags.ruthless || s.story.flags.conqueror || s.story.flags.crown || s.story.flags.industry);
  const stance = kept ? 'Stewardship kept the fields and the old ground.' : taken ? 'The saved banner held the valley and its new tools.' : 'The valley remains, marked by the choices that were saved.';
  const logs = (s.story.choices || []).map((flag, index) => data?.STORY?.[index]?.ch?.find(choice => choice.flag === flag)?.log).filter(Boolean);
  const echo = logs.length ? logs.join(' ') : 'No chapter record was saved.';
  return `The Valley We Keep. ${stance} ${rival} is still part of that record. ${echo} Reading this conclusion grants nothing.`;
}
export function questReady(s, data, id) {
  const template = data.QUEST_TEMPLATES.find(quest => quest.id === id);
  if (!template || s.quests[id]?.claimed) return false;
  if (template.need === 'wins') return Object.entries(s.story.flags).filter(([key, value]) => key.startsWith('cleared:') && value === true).length >= template.v;
  if (template.need === 'age') return s.age >= template.v;
  if (template.need === 'creature') return s.army.some(stack => stack.kind === 'creature');
  if (template.need === 'rank') return s.army.some(stack => stack.rank >= template.v);
  if (template.need === 'gear') return GEAR_SLOTS.every(slot => s.hero.equip[slot]);
  if (template.need === 'best') return Math.max(0, ...Object.entries(s.story.flags).filter(([key]) => key.startsWith('endless:')).map(([, value]) => value)) >= template.v;
  return false;
}
export function cost(data, type, level) {
  const building = data.BUILDINGS[type];
  if (!building || !Number.isInteger(level) || level < 0) throw new Error('Invalid building/level');
  return Object.fromEntries(Object.entries(building.c).map(([k, amount]) => [k, Math.round(amount * building.g ** level)]));
}
export function rates(state) {
  const result = Object.fromEntries(resources.map(k => [k, 0]));
  for (const p of state.plots) if (producers[p.type]) { const [key, rate] = producers[p.type]; result[key] += p.level * rate; }
  return result;
}
export function effectiveClockNow(wallNow, state) {
  if (!Number.isFinite(wallNow) || wallNow < 0) throw new Error('Invalid time');
  if (state && Number.isFinite(state.clock) && wallNow < state.clock) return state.clock;
  return wallNow;
}
const emptyReport = () => ({ elapsedMs: 0, creditedMs: 0, capped: false, income: { food: 0, wood: 0, stone: 0, gold: 0 }, completed: [] });
function settle(state, now, data, caps = [8, 7, 6, 5, 4, 3.5, 3, 3]) {
  validate(state, data);
  if (!Number.isFinite(now) || now < 0) throw new Error('Invalid time');
  if (now <= state.clock) return { state: structuredClone(state), report: emptyReport() }; // Never complete early or credit reversed time.
  const s = structuredClone(state), start = s.clock, creditedEnd = Math.min(now, start + caps[s.age] * 3600000);
  const report = { elapsedMs: now - start, creditedMs: creditedEnd - start, capped: creditedEnd < now, income: { food: 0, wood: 0, stone: 0, gold: 0 }, completed: [] };
  let cursor = start;
  const boundaries = [...new Set(s.buildJobs.filter(j => j.completesAt <= creditedEnd).map(j => Math.max(start, j.completesAt)))].sort((a, b) => a - b);
  const finish = job => {
    const p = job.plotId === 'walls' ? s.walls : s.plots.find(p => p.id === job.plotId);
    p.level = job.targetLevel;
    report.completed.push({ plotId: job.plotId, type: job.type, targetLevel: job.targetLevel });
  };
  for (const end of [...boundaries, creditedEnd]) {
    const income = rates(s);
    for (const k of resources) {
      const gained = income[k] * (end - cursor) / 1000;
      s.resources[k] += gained;
      report.income[k] += gained;
    }
    for (const job of s.buildJobs.filter(j => j.completesAt <= end)) finish(job);
    s.buildJobs = s.buildJobs.filter(j => j.completesAt > end); cursor = end;
  }
  // Jobs beyond the income cap still complete at the actual resume time, and they earn nothing for the uncredited gap.
  for (const job of s.buildJobs.filter(j => j.completesAt <= now)) finish(job);
  s.buildJobs = s.buildJobs.filter(j => j.completesAt > now);
  reconcileTutorialBuildSteps(s);
  s.clock = now; s.revision++;
  validate(s, data); return { state: s, report };
}
export function advance(state, now, data, caps) { return settle(state, now, data, caps).state; }
export function advanceReported(state, now, data, caps) { return settle(state, now, data, caps); }

// Internal defense simulation. It does not purchase, grant, or append a dedupe record.
export function advanceActiveDefense(state, dt) {
  if (!state?.defense || state.defense.status !== 'ACTIVE' || state.defense.paused) return state;
  const next = structuredClone(state);
  next.defense = advanceDefense(next.defense, dt, { paused: false, speed: next.defense.speed });
  return next;
}
export function formatResume(report) {
  if (!report || (report.creditedMs < 1000 && report.completed.length === 0)) return '';
  const minutes = Math.floor(report.creditedMs / 60000);
  const seconds = Math.floor((report.creditedMs % 60000) / 1000);
  const gained = resources.filter(k => report.income[k] > 0).map(k => `${k} +${report.income[k].toFixed(2)}`);
  const built = report.completed.map(job => `${job.type} level ${job.targetLevel}`);
  return `Away time credited ${minutes}m ${seconds}s.${report.capped ? ' The age production cap stopped the rest.' : ''} ${gained.length ? 'Gained ' + gained.join(', ') + '.' : 'No production was credited.'} ${built.length ? 'Completed ' + built.join(', ') + '.' : 'No construction finished.'}`;
}
function syncActiveAdventure(s) {
  if (s.adventure) {
    if (!s.adventureRegions) s.adventureRegions = {};
    s.adventureRegions[s.adventureWorldId] = structuredClone(s.adventure);
  }
}
function applyBattleResult(s, data) {
  const battle = s.battle;
  if (!battle || battle.status !== 'RESOLVED' || !battle.pendingSettlement || battle.settled) throw new Error('No pending battle result');
  if (battle.practice === 'skirmish' || battle.practice === 'challenge') {
    if (battle.practice === 'challenge') {
      if (!s.practice) s.practice = { challenges: {} };
      s.practice.challenges[battle.id] = {
        winner: battle.outcome?.winner ?? 'none',
        seed: battle.challenge?.seed ?? null,
        label: battle.challenge?.label ?? null,
      };
    }
    s.battle = null;
    return;
  }
  if (battle.practice !== 'campaign') throw new Error('Unsupported battle');
  const flag = `battle:${battle.id}`;
  if (s.story.flags[flag]) throw new Error('Battle already settled');
  const winner = battle.outcome?.winner;
  if (s.adventure?.pendingEncounter && Array.isArray(battle.adventureCell)) {
    const pending = s.adventure.pendingEncounter;
    s.adventure.encounterPacks ??= {};
    s.adventure.encounterPacks[pending.cell.join(',')] = structuredClone(pending.pack);
  }
  const recoveryByStackId = new Map(
    calculateFirstAidRecovery(battle, s.hero.skills.firstaid).stacks.map(row => [row.id, row])
  );
  for (const stack of battle.stacks) {
    if (!stack.campaignId) continue;
    const army = s.army.find(item => item.id === stack.campaignId);
    if (!army) continue;
    const summary = recoveryByStackId.get(stack.id);
    const count = summary ? summary.finalCount : stack.count;
    army.count = count;
    if (winner !== 'retreat' && army.count > 0) addRankXp(army, Math.round((stack.dealt || 0) * 0.05) + (winner === 'p' ? 20 : 6));
  }
  s.army = s.army.filter(stack => stack.count > 0);
  s.hero.mana = Math.min(manaMax(s, data), Math.max(0, battle.mana ?? s.hero.mana));
  s.rngState = battle.rngState >>> 0;
  const isDuel = Boolean(battle.id?.startsWith('duel-') || battle.encounterId?.startsWith('duel-'));
  if (winner === 'p') {
    const reward = battle.reward
      ? battle.reward
      : isDuel
        ? (battle.power != null ? withSpoils(s.story.flags || {}, duelReward(battle.power)) : { gold: 150, food: 0 })
        : withSpoils(s.story.flags || {}, { gold: 150 });
    gain(s, reward);
    grantHeroXp(s, data, Math.round(110 * (battle.difficulty || 1)), levelOf(s, 'hall'));
    rollLoot(s, data, battle.difficulty || 1).forEach((drop, index) => {
      s.inventory.push({ ...drop, id: `loot-${s.revision}-${index}-${drop.slot}` });
    });
    if (battle.isBossEncounter) {
      s.story.rivalStats ??= { encounters: 0, defeated: 0, wounds: 0 };
      s.story.rivalStats.defeated += 1;
      s.story.rivalStats.wounds += 1;
    }
    if (s.adventure && Array.isArray(battle.adventureCell)) {
      s.adventure.x = battle.adventureCell[0];
      s.adventure.y = battle.adventureCell[1];
      const cell = s.adventure.pendingEncounter?.cell;
      if (cell) {
        const guard = `${cell[0]},${cell[1]}`;
        if (!s.adventure.resolvedGuards.includes(guard)) s.adventure.resolvedGuards.push(guard);
      }
      s.adventure.pendingEncounter = null;
      syncActiveAdventure(s);
    }
    const encounterId = s.adventure && Array.isArray(battle.adventureCell) && !battle.encounterId.startsWith(s.adventureWorldId + ':')
      ? `${s.adventureWorldId}:${battle.encounterId}` : battle.encounterId;
    s.story.flags[`cleared:${encounterId}`] = true;
  } else if (winner === 'retreat') {
    if (s.adventure?.pendingEncounter) s.adventure.pendingEncounter.retreated = true;
    if (s.adventure && Array.isArray(battle.origin)) {
      s.adventure.x = battle.origin[0];
      s.adventure.y = battle.origin[1];
    }
    syncActiveAdventure(s);
  } else if (s.adventure && Array.isArray(battle.origin)) {
    s.adventure.x = battle.origin[0];
    s.adventure.y = battle.origin[1];
    s.adventure.pendingEncounter = null;
    syncActiveAdventure(s);
  } else if (s.adventure && Array.isArray(battle.adventureCell)) {
    s.adventure.x = battle.adventureCell[0];
    s.adventure.y = battle.adventureCell[1];
    s.adventure.pendingEncounter = null;
    syncActiveAdventure(s);
  }
  if (isDuel && s.war) s.war.duelOffer = null;
  s.story.flags[flag] = winner;
  s.battle = null;
}
function grantDefenseExperience(s, session, participants = settleDefenseParticipants(session)) {
  for (const row of participants.towers) {
    if (!row.placed || !(row.xp > 0)) continue;
    const tower = s.towers.find(item => item.id === row.id);
    if (tower) addRankXp(tower, row.xp);
  }
  for (const row of participants.armies) {
    if (!(row.xp > 0)) continue;
    const stack = s.army.find(item => item.id === row.stackId);
    if (stack && stack.count > 0) addRankXp(stack, row.xp);
  }
}
function settleDefense(s, data) {
  const session = s.defense;
  if (!session || session.status !== 'RESOLVED' || !session.pendingSettlement) throw new Error('No pending defense result');
  if (session.practice === 'skirmish') {
    s.defense = null;
    return;
  }
  if (session.adventureOrigin) {
    if (session.adventureOrigin.worldId !== s.adventureWorldId) throw new Error('Adventure origin mismatch');
    adventureDefenseSite(s, session.adventureOrigin.siteId);
  }
  const participants = settleDefenseParticipants(session);
  for (const row of participants.armies) {
    const stack = s.army.find(item => item.id === row.stackId);
    if (!stack) continue;
    stack.count = row.survivors;
  }
  s.army = s.army.filter(item => item.count > 0);
  // Session XP is fractional. One rounded grant per owned id. A wrecked tower keeps its rank.
  grantDefenseExperience(s, session, participants);
  if (session.practice === 'endless') {
    s.story.flags[`endless:${session.id}`] = session.clearedWaves;
    s.defense = null;
    return;
  }
  if (session.winner === 'p') {
    const difficulty = session.difficulty || 1;
    const spoils = session.reward && typeof session.reward === 'object'
      ? session.reward
      : withSpoils(s.story.flags || {}, {
          gold: Math.round(150 * difficulty),
          food: Math.round(100 * difficulty),
        });
    gain(s, spoils);
    grantHeroXp(s, data, Math.round(90 * difficulty), levelOf(s, 'hall'));
    rollLoot(s, data, difficulty * 0.6).forEach((drop, index) => {
      s.inventory.push({ ...drop, id: `siege-${s.revision}-${index}-${drop.slot || drop.artifactId || 'drop'}` });
    });
    if (!session.adventureOrigin && !s.story.flags[`siege:${session.id}`]) {
      s.campaign ??= { cleared: 0 };
      s.campaign.cleared += 1;
    }
  }
  if (session.adventureOrigin && s.adventure) {
    if (session.winner === 'p') {
      const siteId = session.adventureOrigin.siteId || 'outpost';
      if (session.adventureDefenseMode === 'ambush') {
        s.story.flags[`ambush-cleared:${session.adventureOrigin.worldId}:${siteId}`] = true;
      } else {
        if (!s.adventure.capturedSettlements) s.adventure.capturedSettlements = [];
        if (!s.adventure.capturedSettlements.includes(siteId)) s.adventure.capturedSettlements.push(siteId);
      }
    }
    syncActiveAdventure(s);
  }
  s.story.flags[`siege:${session.id}`] = session.winner;
  s.defense = null;
}
export function command(state, input, now, data) {
  validate(state, data);
  if (typeof input?.id !== 'string' || !input.id || input.id.length > 128 || !Number.isFinite(now) || now < state.clock) throw new Error('Invalid transaction/time');
  const fingerprint = JSON.stringify({ type: input.type, payload: input.payload });
  if (Object.hasOwn(state.settledTransactions, input.id)) {
    if (state.settledTransactions[input.id] !== fingerprint) throw new Error('Transaction ID conflict');
    return structuredClone(state);
  }
  const s = advance(state, now, data);
  ensureDwellingHistory(s);
  const payload = input.payload ?? {};
  const defenseWasMeaningful = Boolean(s.defense && (s.defense.time > 0 || s.defense.clearedWaves > 0 || s.defense.winner === 'p'));
  const battlePending = s.battle && (s.battle.status === 'PENDING' || s.battle.status === 'ACTIVE' || s.battle.pendingSettlement);
  const defensePending = s.defense && (s.defense.status === 'PREP' || s.defense.status === 'ACTIVE' || s.defense.pendingSettlement);
  const localPreferences = ['SETTINGS', 'TUTORIAL_SKIP', 'TUTORIAL_REVIEW'].includes(input.type);
  if (battlePending && !localPreferences && !['BATTLE', 'SETTLE_BATTLE', 'DEPLOY_BATTLE_STACK', 'AUTO_DEPLOY_BATTLE', 'SWAP_BATTLE_RESERVE', 'START_DEPLOYED_BATTLE', 'CANCEL_BATTLE_SETUP'].includes(input.type)) throw new Error('Battle result is pending');
  if (defensePending && !localPreferences && ![
    'DEFENSE', 'SETTLE_DEFENSE', 'RETREAT_DEFENSE', 'EARLY_CALL',
    'DEPLOY_DEFENSE', 'DEPLOY_ARMY', 'DEFENSE_CAST',
    'DEPLOY_DEFENSE_TOWER', 'DEPLOY_DEFENSE_HERO', 'DEPLOY_DEFENSE_STACK',
    'PICKUP_DEFENSE_PIECE', 'REPOSITION_DEFENSE_PIECE', 'AUTO_PLACE_DEFENSE', 'BEGIN_DEFENSE_WAVE',
  ].includes(input.type)) throw new Error('Defense result is pending');
  if (input.type === 'BUILD') {
    const { plotId, building } = payload;
    const p = plotId === 'walls' ? s.walls : s.plots.find(p => p.id === plotId);
    if (!p || !data.BUILDINGS[building] || s.buildJobs.some(j => j.plotId === plotId)) throw new Error('Invalid or occupied build destination');
    if ((plotId === 'townhall') !== (building === 'townhall') || (plotId === 'walls') !== (building === 'walls') || (p.type && p.type !== building)) throw new Error('Wrong building site');
    if (unique.has(building) && s.plots.some(q => q.id !== plotId && q.type === building)) throw new Error('Facility already exists');
    const payment = cost(data, building, p.level);
    if (Object.entries(payment).some(([k, n]) => s.resources[k] < n)) throw new Error('Not enough resources');
    const sum = Object.values(payment).reduce((a, b) => a + b, 0), duration = building === 'quarry' && p.level === 0 ? 3000 : Math.round(3000 + Math.min(1, Math.max(0, (sum - 300) / 2200)) * 5000);
    for (const [k, n] of Object.entries(payment)) s.resources[k] -= n;
    if (plotId !== 'walls') p.type = building;
    s.buildJobs.push({ id: input.id, plotId, type: building, targetLevel: p.level + 1, completesAt: now + duration });
  } else if (input.type === 'AGE_UP') {
    if (s.age >= 7) throw new Error('Already the last age');
    const hall = s.plots.find(p => p.id === 'townhall');
    if (!hall || hall.level < s.age + 2) throw new Error('Town Hall level too low');
    pay(s, agePrice(s.age));
    s.age += 1;
  } else if (input.type === 'RECRUIT') {
    if (levelOf(s, 'barracks') < 1) throw new Error('Barracks required');
    if (!data.ROLES[payload.role]) throw new Error('Invalid role');
    const mode = payload.mode ?? null;
    if (mode !== null && mode !== 'new' && mode !== 'reinforce') throw new Error('Invalid recruit mode');
    const rankZeroMatches = s.army.filter(a => a.kind === 'role' && a.type === payload.role && a.age === s.age && (a.rank || 0) === 0);
    const chosenMatch = payload.stackId != null
      ? rankZeroMatches.find(a => a.id === payload.stackId)
      : rankZeroMatches[0];
    if (mode === 'reinforce') {
      if (!chosenMatch) throw new Error('No matching rank-0 stack');
      pay(s, recruitCost(data, payload.role, s.age));
      chosenMatch.count += 5;
    } else if (mode === 'new' || !chosenMatch) {
      if (s.army.length >= armyCapacity(s)) throw new Error('Army capacity');
      pay(s, recruitCost(data, payload.role, s.age));
      s.army.push({ id: `army-${input.id}`, kind: 'role', type: payload.role, age: s.age, count: 5, rank: 0, xp: 0 });
    } else {
      pay(s, recruitCost(data, payload.role, s.age));
      chosenMatch.count += 5;
    }
  } else if (input.type === 'REINFORCE_STACK') {
    const stack = s.army.find(item => item.id === payload.stackId);
    if (!stack) throw new Error('Unknown army stack');
    pay(s, stackReinforceCost(data, stack));
    stack.count += 5;
  } else if (input.type === 'DISBAND_STACK') {
    if (s.battle || s.defense) throw new Error('Cannot disband during battle or defense');
    if (payload.confirm !== true) throw new Error('Disband must be confirmed');
    const index = s.army.findIndex(item => item.id === payload.stackId);
    if (index < 0) throw new Error('Unknown army stack');
    s.army.splice(index, 1);
  } else if (input.type === 'BUY_TOWER') {
    if (!data.TOWERS[payload.family]) throw new Error('Invalid tower');
    if (s.towers.length >= towerCapacity(s)) throw new Error('Workshop capacity');
    pay(s, towerPurchaseCost(data, payload.family, s.age));
    s.towers.push({ id: `tower-${input.id}`, fam: payload.family, tier: s.age, rank: 0, xp: 0 });
  } else if (input.type === 'RETROFIT') {
    const tower = s.towers.find(t => t.id === payload.towerId);
    if (!tower) throw new Error('Unknown tower');
    if (tower.tier === s.age) throw new Error('Retrofit is a no-op');
    const old = tower.tier;
    pay(s, { wood: 120 * (old + 1), stone: 100 * (old + 1), gold: 80 * (old + 1) });
    tower.tier = s.age;
  } else if (input.type === 'FORGE') {
    if (!GEAR_SLOTS.includes(payload.slot)) throw new Error('Invalid slot');
    const offer = forgeOffer(s.age, levelOf(s, 'armory'), payload.quality ?? null);
    pay(s, offer.cost);
    s.inventory.push({ id: `item-${input.id}`, kind: 'gear', slot: payload.slot, age: s.age, quality: offer.quality });
  } else if (input.type === 'EQUIP') {
    const index = s.inventory.findIndex(item => item.id === payload.itemId);
    if (index < 0) throw new Error('Item is not in the bag');
    const item = s.inventory[index];
    const previous = s.hero.equip[item.slot];
    if (item.kind === 'artifact' && Object.values(s.hero.equip).some(other => other && other.kind === 'artifact' && other.artifactId === item.artifactId)) throw new Error('Duplicate artifact');
    s.inventory.splice(index, 1);
    if (previous) s.inventory.push(previous);
    s.hero.equip[item.slot] = item;
    s.hero.mana = Math.min(s.hero.mana, manaMax(s, data));
  } else if (input.type === 'UNEQUIP') {
    const item = s.hero.equip[payload.slot];
    if (!item) throw new Error('Empty slot');
    s.hero.equip[payload.slot] = null;
    s.inventory.push(item);
    s.hero.mana = Math.min(s.hero.mana, manaMax(s, data));
  } else if (input.type === 'MARKET') {
    if (s.age < 1) throw new Error('Market opens in the Bronze Age');
    const quote = marketQuote(payload.side, payload.resource);
    pay(s, quote.spend);
    gain(s, quote.gain);
  } else if (input.type === 'SET_CLASS') {
    if (!data.CLASSES[payload.class]) throw new Error('Invalid class');
    if (s.hero.xp !== 0 || s.inventory.length || Object.values(s.hero.equip).some(Boolean) || s.adventure || s.battle || s.defense) throw new Error('Class is already committed');
    s.hero.class = payload.class;
    s.hero.mana = manaMax(s, data);
    if (s.originalSpellLearning === true) {
      s.hero.spells = [...new Set([data.CLASSES[payload.class]?.spell, 'arrow'].filter(Boolean))];
      s.hero.spellOffer = null;
    }
  } else if (input.type === 'SET_ORIGINAL_SPELL_LEARNING') {
    if (s.hero.xp !== 0 || s.inventory.length || Object.values(s.hero.equip).some(Boolean) || s.adventure || s.battle || s.defense) {
      throw new Error('Hero setup is already committed');
    }
    const enabled = Boolean(payload.enabled ?? payload.originalSpellLearning);
    s.originalSpellLearning = enabled;
    if (enabled) {
      s.hero.spells = [...new Set([data.CLASSES[s.hero.class]?.spell, 'arrow'].filter(Boolean))];
    } else {
      delete s.hero.spells;
      delete s.hero.spellOffer;
    }
  } else if (input.type === 'SET_HERO_NAME') {
    s.hero.name = sanitizeHeroName(payload.name);
  } else if (input.type === 'SET_HERO_BANNER') {
    if (!HERO_BANNERS.includes(payload.banner)) throw new Error('Invalid hero banner');
    s.hero.banner = payload.banner;
  } else if (input.type === 'OFFER_SPELL' || input.type === 'LEARN_SPELL') {
    if (s.originalSpellLearning !== true) throw new Error('Original spell learning is not enabled');
    const region = s.adventure ? getRegionDefinition(s.adventureWorldId) : null;
    const atFriendlySettlement = !s.adventure || s.adventure.atTown
      || (atAdventureSite(s, 'town') && (!region?.settlement?.hostile || s.adventure.capturedSettlements?.includes('town')));
    const atShrine = Boolean(s.adventure && !s.adventure.atTown && atAdventureSite(s, 'shrine'));
    const atWitch = Boolean(s.adventure && !s.adventure.atTown && atAnySiteEvent(s) && s.adventure.siteEvent?.kind === 'witch' && !s.adventure.siteEvent.resolved);
    if (!atFriendlySettlement && !atShrine && !atWitch) throw new Error('Reach a friendly settlement, shrine, or teacher to learn spells');
    if (s.adventure?.pendingEncounter && String(s.adventure.pendingEncounter.status).startsWith('UNRESOLVED')) throw new Error('Clear the guard first');
    const offer = ensureSpellOffer(s, data);
    if (!offer) throw new Error('No new learnable spells; raise Wisdom');
    if (input.type === 'LEARN_SPELL') {
      const targetId = payload.spellId ?? offer.spellId;
      if (targetId !== offer.spellId) {
        const eligible = eligibleUnknownSpells(s, data);
        if (!eligible.includes(targetId) && data.SPELLS[targetId]) throw new Error('Spell is already known or above Wisdom');
        throw new Error('Spell does not match the current offer');
      }
      pay(s, { gold: 200 });
      s.hero.spells = Array.isArray(s.hero.spells) ? [...s.hero.spells, targetId] : [targetId];
      s.hero.spellOffer = null;
      if (atWitch && !atFriendlySettlement && !atShrine) {
        s.adventure.siteEvent.resolved = true;
        s.adventure.siteEvent.choice = 'learn';
        syncActiveAdventure(s);
      }
    }
  } else if (input.type === 'CHOOSE_RIVAL') {
    if (s.story.rival) throw new Error('Rival is already chosen');
    if (!RIVALS.includes(payload.name)) throw new Error('Invalid rival');
    s.story.rival = payload.name;
  } else if (input.type === 'STORY_CHOICE') {
    // Chapter N opens at age N and pays once. Later ages do not replay an earlier reward.
    const chapter = data.STORY[s.story.chapter];
    if (!chapter || s.age < s.story.chapter) throw new Error('Chapter is not open in this age');
    const choice = chapter?.ch?.[payload.index];
    if (!choice) throw new Error('Invalid choice');
    gain(s, choice.fx || {});
    s.story.flags[choice.flag] = true;
    s.story.choices.push(choice.flag);
    s.story.chapter += 1;
  } else if (input.type === 'ACK_FUTURE') {
    if (s.age < 7 || s.story.chapter < data.STORY.length) throw new Error('Future conclusion is not open');
    if (s.story.futureSeen) throw new Error('Future conclusion already kept');
    s.story.futureSeen = true;
  } else if (input.type === 'CLAIM_QUEST') {
    const template = data.QUEST_TEMPLATES.find(quest => quest.id === payload.id);
    if (!template) throw new Error('Invalid quest');
    if (s.quests[template.id].claimed) throw new Error('Quest already claimed');
    if (!questReady(s, data, template.id)) throw new Error('Quest is not complete');
    gain(s, template.rw || {});
    s.quests[template.id].claimed = true;
  } else if (input.type === 'CLAIM_MILESTONE') {
    const age = payload.age;
    if (!Number.isInteger(age) || age < 0 || age > 7) throw new Error('Invalid milestone');
    if (s.age < age) throw new Error('Milestone is not reached');
    s.story.milestonePaid ??= {};
    if (s.story.milestonePaid[age]) throw new Error('Milestone already claimed');
    const reward = AGE_MILESTONES[age];
    if (!reward) throw new Error('Invalid milestone');
    gain(s, reward);
    s.story.milestones[age] = true;
    s.story.milestonePaid[age] = true;
  } else if (input.type === 'ENTER_ADVENTURE') {
    if (s.battle) throw new Error('Journey already open');
    if (s.adventure) {
      if (!s.adventure.atTown) throw new Error('Journey already open');
      s.adventure.atTown = false;
      syncActiveAdventure(s);
    } else {
      if (!s.adventureRegions) s.adventureRegions = {};
      if (s.adventureRegions[s.adventureWorldId]) {
        s.adventure = structuredClone(s.adventureRegions[s.adventureWorldId]);
        s.adventure.atTown = false;
      } else {
        const geometry = adventureGeometry(s.adventureWorldId, s.seed);
        const heroAnchor = geometry.anchors.hero;
        const x = Math.floor(heroAnchor[0]);
        const y = Math.floor(heroAnchor[1]);
        const { offers: cacheOffers, breakdown: cacheOfferBreakdown } = buildAdventureCacheOfferDetails(s);
        s.adventure = { geometryVersion: ADVENTURE_GEOMETRY_VERSION, x, y, moves: dailyMoves(s, data), visited: [`${x},${y}`], resolvedGuards: [], cacheOffers, cacheOfferBreakdown, cacheOffersFrozen: true, collectedCaches: [], siteOffers: makeAdventureSiteOffers(cacheOffers), claimedSites: [], capturedSettlements: [], pendingEncounter: null, atTown: false };
      }
      ensureAdventureEncounterPacks(s, data, s.adventureWorldId, s.adventure);
      if (!s.adventure.pendingEncounter && !s.adventure.siteEvent && atAnySiteEvent(s)) {
        ensureRegionSiteEvent(s, data);
      }
      syncActiveAdventure(s);
    }
  } else if (input.type === 'MOVE') {
    if (!s.adventure || s.adventure.atTown) throw new Error('Not traveling');
    const recovering = Boolean(s.adventure.pendingEncounter?.retreated);
    if (s.adventure.pendingEncounter && !recovering) throw new Error('Unresolved encounter');
    const map = adventureMapForWorld(s.adventureWorldId, s.seed);
    const start = [s.adventure.x, s.adventure.y];
    const route = routeCost(map, start, payload.path);
    let guardAt = -1;
    route.cells.forEach((cell, index) => {
      const key = `${cell[0]},${cell[1]}`;
      if (guardAt < 0 && map.guards.has(key) && !s.adventure.resolvedGuards.includes(key)) guardAt = index;
    });
    if (guardAt >= 0 && guardAt < route.cells.length - 1) throw new Error('Unresolved guard');
    if (recovering && route.cells.some(cell => cell.join(',') === s.adventure.pendingEncounter.cell.join(','))) throw new Error('Unresolved encounter; use the pending encounter to re-engage this guard');
    if (route.cost > s.adventure.moves) throw new Error('Not enough movement');
    if (recovering) s.adventure.pendingEncounter = null;
    s.adventure.lastTravel = { id: input.id, from: [...start], path: route.cells.map(cell => [...cell]), cost: route.cost };
    s.adventure.moves -= route.cost;
    s.adventure.x = route.destination[0];
    s.adventure.y = route.destination[1];
    for (const [x, y] of route.cells) {
      const cell = `${x},${y}`;
      if (!s.adventure.visited.includes(cell)) s.adventure.visited.push(cell);
    }
    if (guardAt >= 0) {
      const cell = route.cells[guardAt];
      const origin = guardAt === 0 ? start : route.cells[guardAt - 1];
      ensureAdventureEncounterPacks(s, data, s.adventureWorldId, s.adventure);
      const storedPack = s.adventure.encounterPacks?.[cell.join(',')];
      if (!storedPack) throw new Error('Missing stored encounter pack');
      s.adventure.pendingEncounter = { id: `${s.adventureWorldId}:guard-${cell[0]},${cell[1]}`, cell, origin, status: 'UNRESOLVED', pack: structuredClone(storedPack) };
    } else if (!s.adventure.pendingEncounter && !s.adventure.siteEvent && atAnySiteEvent(s)) {
      ensureRegionSiteEvent(s, data);
    }
    syncActiveAdventure(s);
  } else if (input.type === 'CLAIM_ADVENTURE_CACHE') {
    if (!s.adventure || s.adventure.atTown) throw new Error('Not traveling');
    if (s.adventure.pendingEncounter && String(s.adventure.pendingEncounter.status).startsWith('UNRESOLVED')) throw new Error('Clear the guard first');
    const id = payload.id;
    const anchor = adventureGeometry(s.adventureWorldId, s.seed).anchors[id];
    if (!resources.includes(id) || !anchor) throw new Error('Invalid cache');
    const cell = `${Math.floor(anchor[0])},${Math.floor(anchor[1])}`;
    if (`${s.adventure.x},${s.adventure.y}` !== cell) throw new Error('Reach the cache first');
    if (s.adventure.collectedCaches.includes(id)) throw new Error('Cache already collected');
    const amount = s.adventure.cacheOffers[id];
    gain(s, { [id]: amount });
    s.adventure.collectedCaches.push(id);
    syncActiveAdventure(s);
  } else if (input.type === 'EXPLORE_SITE_EVENT') {
    if (!s.adventure || s.adventure.atTown) throw new Error('Not traveling');
    if (s.adventure.pendingEncounter && String(s.adventure.pendingEncounter.status).startsWith('UNRESOLVED')) throw new Error('Clear the guard first');
    if (payload.siteId != null) {
      if (!SITE_EVENT_IDS.includes(payload.siteId) || !atAdventureSite(s, payload.siteId)) throw new Error('Reach the exploration site first');
    } else if (!atAnySiteEvent(s)) {
      throw new Error('Reach the exploration site first');
    }
    const ev = ensureRegionSiteEvent(s, data);
    const choice = payload.choice ?? 'preview';
    if (choice === 'preview' || choice === 'cancel') {
      syncActiveAdventure(s);
    } else {
      if (ev.resolved) throw new Error('Site event already resolved');
      if (choice === 'decline') {
        ev.resolved = true;
        ev.choice = 'decline';
      } else if (ev.kind === 'smith' && choice === 'pay') {
        if (!s.army.length) throw new Error('No army stacks to sharpen');
        pay(s, { gold: 150 });
        for (const stack of s.army) addRankXp(stack, 25);
        ev.resolved = true;
        ev.choice = 'pay';
      } else if (ev.kind === 'refugees' && (choice === 'feed' || choice === 'conscript')) {
        const terms = refugeeTerms(s.story.flags || {});
        if (choice === 'feed') {
          pay(s, { food: terms.feedFood });
          grantHeroXp(s, data, terms.feedXp, levelOf(s, 'hall'));
          s.story.flags.generous = true;
          if (terms.join > 0 && s.army.length < armyCapacity(s)) {
            s.army.push({ id: `army-${input.id}`, kind: 'role', type: 'melee', age: s.age, count: terms.join, rank: 0, xp: 0 });
          }
        } else {
          if (s.army.length >= armyCapacity(s)) throw new Error('Army capacity');
          s.army.push({ id: `army-${input.id}`, kind: 'role', type: 'melee', age: s.age, count: terms.conscript, rank: 0, xp: 0 });
          s.story.flags.ruthless = true;
        }
        ev.resolved = true;
        ev.choice = choice;
      } else if (ev.kind === 'battlefield' && (choice === 'scavenge' || choice === 'salvage')) {
        if (choice === 'scavenge') {
          gain(s, { stone: 200, gold: 150 });
        } else {
          s.inventory.push({
            id: `salvage-${input.id}`,
            kind: 'gear',
            slot: ev.salvageSlot,
            age: Math.max(0, s.age - 1),
            quality: 0,
          });
        }
        ev.resolved = true;
        ev.choice = choice;
      } else if (ev.kind === 'treasure' && choice === 'claim') {
        if (!Number.isSafeInteger(ev.treasureGold) || ev.treasureGold < 1
          || !isValidTreasureBreakdown(ev.treasureBreakdown, ev.treasureGold)
          || !isValidTreasureGear(ev.treasureGear, s.age)) {
          throw new Error('Invalid site event');
        }
        gain(s, { gold: ev.treasureGold });
        s.inventory.push({
          id: `treasure-gear-${input.id}`,
          ...structuredClone(ev.treasureGear),
        });
        if (ev.treasureArtifactId && Object.hasOwn(data.ARTIFACTS, ev.treasureArtifactId)) {
          s.inventory.push({
            id: `treasure-art-${input.id}`,
            kind: 'artifact',
            artifactId: ev.treasureArtifactId,
            slot: 'accessory',
          });
        }
        ev.resolved = true;
        ev.choice = 'claim';
      } else if (ev.kind === 'witch' && choice === 'learn') {
        if (s.originalSpellLearning !== true) throw new Error('Original spell learning is not enabled');
        const offer = ensureSpellOffer(s, data);
        if (!offer) throw new Error('No new learnable spells; raise Wisdom');
        pay(s, { gold: 200 });
        s.hero.spells = Array.isArray(s.hero.spells) ? [...s.hero.spells, offer.spellId] : [offer.spellId];
        s.hero.spellOffer = null;
        ev.resolved = true;
        ev.choice = 'learn';
      } else {
        throw new Error('Invalid site event choice');
      }
      syncActiveAdventure(s);
    }
  } else if (input.type === 'RESUPPLY_TOWN') {
    if (!s.adventure) throw new Error('Not in adventure');
    if (s.adventure.pendingEncounter && String(s.adventure.pendingEncounter.status).startsWith('UNRESOLVED')) throw new Error('Clear the guard first');
    const region = getRegionDefinition(s.adventureWorldId);
    if (region?.settlement?.hostile && !s.adventure.capturedSettlements?.includes('town')) {
      throw new Error('Cannot resupply at an uncaptured hostile stronghold');
    }
    if (!s.adventure.atTown && !atAdventureSite(s, 'town')) throw new Error('Reach the friendly town first');
    if (s.adventure.townResupplied) throw new Error('Town resupply already claimed in this region');
    gain(s, townResupply(s.story.flags || {}));
    s.adventure.townResupplied = true;
    syncActiveAdventure(s);
  } else if (input.type === 'CLAIM_ADVENTURE_SITE') {
    if (!s.adventure || s.adventure.atTown) throw new Error('Not traveling');
    if (s.adventure.pendingEncounter && String(s.adventure.pendingEncounter.status).startsWith('UNRESOLVED')) throw new Error('Clear the guard first');
    const id = payload.id;
    if (id === 'mill' || id === 'mine' || id === 'outpost-fort') throw new Error('Kingdom production supplies this resource');
    if (id !== 'ruin' || !atAdventureSite(s, id)) throw new Error('Reach a claimable Adventure site first');
    if (s.adventure.claimedSites.includes(id)) throw new Error('Adventure site already claimed');
    grantHeroXp(s, data, s.adventure.siteOffers.ruinXp, levelOf(s, 'hall'));
    s.adventure.claimedSites.push(id);
    if (!s.adventure.capturedSettlements) s.adventure.capturedSettlements = [];
    if (!s.adventure.capturedSettlements.includes(id)) s.adventure.capturedSettlements.push(id);
    syncActiveAdventure(s);
  } else if (['OFFER_ADVENTURE_SHRINE_SKILL', 'CLAIM_ADVENTURE_SHRINE_WISDOM', 'OFFER_ADVENTURE_SHRINE_WISDOM', 'CLAIM_ADVENTURE_SHRINE_KNO', 'CLAIM_ADVENTURE_SHRINE_XP', 'VISIT_ADVENTURE_SHRINE'].includes(input.type)) {
    const requested = { OFFER_ADVENTURE_SHRINE_SKILL: 'skill', CLAIM_ADVENTURE_SHRINE_WISDOM: 'spell', OFFER_ADVENTURE_SHRINE_WISDOM: 'spell', CLAIM_ADVENTURE_SHRINE_KNO: 'kno', CLAIM_ADVENTURE_SHRINE_XP: 'xp' };
    applyAdventureShrine(s, data, requested[input.type] || getRegionDefinition(s.adventureWorldId)?.shrine?.type,
      input.type === 'OFFER_ADVENTURE_SHRINE_WISDOM' || input.type === 'VISIT_ADVENTURE_SHRINE');
  } else if (input.type === 'TRAVEL_REGION') {
    if (!s.adventure || s.adventure.atTown) throw new Error('Not traveling');
    if (s.adventure.pendingEncounter && String(s.adventure.pendingEncounter.status).startsWith('UNRESOLVED')) throw new Error('Unresolved encounter');
    const currentRegion = getRegionDefinition(s.adventureWorldId);
    if (!currentRegion) throw new Error('Unknown current region');
    if (!payload.targetRegionId && !currentRegion.nextRegionId) {
      throw new Error('Dominion journey is complete; final realm has no subsequent region');
    }
    const targetRegionId = payload.targetRegionId || currentRegion.nextRegionId;
    if (!targetRegionId || !adventureWorldIds.has(targetRegionId)) throw new Error('Invalid target region');
    if (targetRegionId === s.adventureWorldId) throw new Error('Already in this region');

    const isForward = targetRegionId === currentRegion.nextRegionId;
    const isBackward = targetRegionId === currentRegion.prevRegionId;
    if (!isForward && !isBackward) throw new Error('Can only travel to adjacent connected regions');

    const currentExit = currentRegion.exit;
    if (isForward) {
      const atExit = (s.adventure.x === currentExit.cell[0] && s.adventure.y === currentExit.cell[1])
        || (s.adventure.x === currentExit.approach[0] && s.adventure.y === currentExit.approach[1]);
      if (!atExit) throw new Error('Reach the region exit first');
      if (!regionExitUnlocked(s, currentRegion)) throw new Error('Required regional objectives not met');
    } else if (isBackward) {
      const atEntrance = (s.adventure.x === currentRegion.entrance[0] && s.adventure.y === currentRegion.entrance[1]);
      const townApproach = adventureGeometry(s.adventureWorldId, s.seed).sites.find(site => site.id === 'town')?.approach;
      const atTownApproach = townApproach && s.adventure.x === townApproach[0] && s.adventure.y === townApproach[1];
      if (!atEntrance && !atTownApproach) throw new Error('Reach the region entrance or town to backtrack');
    }

    const currentMoves = s.adventure.moves;
    if (!s.adventureRegions) s.adventureRegions = {};
    if (s.dwelling && !s.dwelling.claimed) s.adventure.dwelling = structuredClone(s.dwelling);
    s.adventureRegions[s.adventureWorldId] = structuredClone(s.adventure);

    const targetRegion = getRegionDefinition(targetRegionId);
    s.adventureWorldId = targetRegionId;

    let landingCell = isForward ? targetRegion.entrance : targetRegion.exit.approach;

    if (s.adventureRegions[targetRegionId]) {
      s.adventure = structuredClone(s.adventureRegions[targetRegionId]);
      s.adventure.x = landingCell[0];
      s.adventure.y = landingCell[1];
      s.adventure.moves = currentMoves;
      s.adventure.atTown = false;
      const visitKey = `${landingCell[0]},${landingCell[1]}`;
      if (!s.adventure.visited.includes(visitKey)) s.adventure.visited.push(visitKey);
      s.dwelling = s.adventure.dwelling ? structuredClone(s.adventure.dwelling) : null;
    } else {
      const geometry = adventureGeometry(targetRegionId, s.seed);
      const { offers: cacheOffers, breakdown: cacheOfferBreakdown } = buildAdventureCacheOfferDetails(s);
      const x = landingCell[0];
      const y = landingCell[1];
      s.adventure = {
        geometryVersion: ADVENTURE_GEOMETRY_VERSION,
        x, y,
        moves: currentMoves,
        visited: [`${x},${y}`],
        resolvedGuards: [],
        cacheOffers,
        cacheOfferBreakdown,
        cacheOffersFrozen: true,
        collectedCaches: [],
        siteOffers: makeAdventureSiteOffers(cacheOffers),
        claimedSites: [],
        capturedSettlements: [],
        pendingEncounter: null,
        atTown: false,
        dwelling: null
      };
      s.dwelling = null;
    }
    ensureAdventureEncounterPacks(s, data, s.adventureWorldId, s.adventure);
    if (!s.adventure.pendingEncounter && !s.adventure.siteEvent && atAnySiteEvent(s)) {
      ensureRegionSiteEvent(s, data);
    }
    s.adventureRegions[targetRegionId] = structuredClone(s.adventure);
  } else if (input.type === 'START_ADVENTURE_DEFENSE') {
    if (s.battle || s.defense) throw new Error('Battle already open');
    if (!s.adventure || s.adventure.atTown) throw new Error('Not in adventure');
    const siteId = payload.siteId;
    adventureDefenseSite(s, siteId);
    const mode = payload.mode ?? null;
    if (mode !== null && mode !== 'ambush' && mode !== 'garrison') throw new Error('Invalid adventure defense mode');
    const region = getRegionDefinition(s.adventureWorldId);
    const rowScale = Math.min(5, Math.max(0, (region?.order || 1) - 1));
    const waves = mode === 'garrison' ? 5 : 3;
    const difficulty = mode
      ? (1 + (s.age || 0) * 0.4) * (1 + rowScale * 0.12)
      : 1.2;
    const baseReward = mode
      ? { gold: Math.round(180 * (1 + (s.age || 0) * 0.5)), stone: Math.round(120 * (1 + (s.age || 0) * 0.4)) }
      : { gold: Math.round(150 * 1.2), food: Math.round(100 * 1.2) };
    s.defense = createDefense(s, data, { practice: 'siege', waves, difficulty, phase: 'place', includeBoss: mode !== 'ambush' });
    s.defense.baseReward = baseReward;
    s.defense.reward = withSpoils(s.story.flags || {}, s.defense.baseReward);
    s.defense.spoilsApplied = true;
    s.defense.boss = mode === 'garrison';
    if (mode) s.defense.adventureDefenseMode = mode;
    s.defense.adventureOrigin = {
      worldId: s.adventureWorldId,
      cell: [s.adventure.x, s.adventure.y],
      siteId
    };
  } else if (input.type === 'REST') {
    if (!s.adventure || s.adventure.atTown || s.adventure.moves < 1) throw new Error('Not enough movement');
    s.adventure.moves -= 1;
    s.hero.mana = manaMax(s, data);
    syncActiveAdventure(s);
  } else if (input.type === 'RETURN_TOWN') {
    const currentRegion = getRegionDefinition(s.adventureWorldId);
    if (currentRegion?.settlement?.hostile && !s.adventure?.capturedSettlements?.includes('town')) {
      throw new Error('Cannot return to an uncaptured hostile stronghold');
    }
    const townApproach = adventureGeometry(s.adventureWorldId, s.seed).sites.find(site => site.id === 'town')?.approach;
    if (!s.adventure || s.adventure.atTown || !townApproach || s.adventure.x !== townApproach[0] || s.adventure.y !== townApproach[1]) throw new Error('Not at the town approach');
    if (s.adventure.pendingEncounter && String(s.adventure.pendingEncounter.status).startsWith('UNRESOLVED')) throw new Error('Unresolved encounter');
    s.adventure.atTown = true;
    syncActiveAdventure(s);
  } else if (input.type === 'BEGIN_ENCOUNTER') {
    if (s.battle || s.defense) throw new Error('Battle already open');
    const pending = s.adventure?.pendingEncounter;
    const context = pending && String(pending.status).startsWith('UNRESOLVED') && Array.isArray(pending.cell) && pending.pack?.stacks?.length
      ? getAdventureEncounterContext(s.adventureWorldId, pending.cell, pending.origin ?? [s.adventure.x, s.adventure.y], s, data)
      : null;
    s.battle = createEncounterBattle(s, data, context ? { context, deploy: true } : { deploy: true });
    s.battle.id = `battle-${s.adventure.pendingEncounter.id}-r${s.revision}`;
    s.battle.baseReward = { gold: 150 };
    s.battle.reward = withSpoils(s.story.flags || {}, s.battle.baseReward);
    s.battle.spoilsApplied = true;
    const regionDef = getRegionDefinition(s.adventureWorldId);
    const pendingCellKey = pending?.cell?.join(',');
    const geo = adventureGeometry(s.adventureWorldId, s.seed);
    const isRegionGuardian = Boolean(regionDef?.requiredObjectives?.some(obj => {
      if (obj.type !== 'guard') return false;
      const anchor = geo.anchors[obj.targetId] ?? (obj.targetId === 'guard-mine' ? geo.anchors['guard-cache'] : null);
      return anchor && `${Math.floor(anchor[0])},${Math.floor(anchor[1])}` === pendingCellKey;
    }));
    if (pending?.pack?.boss || isRegionGuardian) s.battle.isBossEncounter = true;
    s.battle = passEnemyTurns(s.battle);
  } else if (input.type === 'BATTLE') {
    if (!s.battle || s.battle.status !== 'ACTIVE') throw new Error('No active battle');
    const action = payload.action;
    if (action === 'opponent') {
      const id = activeStackId(s.battle);
      const stack = s.battle.stacks.find(item => item.id === id);
      if (!stack || stack.side === 'p') throw new Error('Player turn');
    } else if (action === 'move') s.battle = battleMove(s.battle, payload.stackId, payload.to);
    else if (action === 'strike') s.battle = strike(s.battle, payload.stackId, payload.targetId, { forceMelee: payload.forceMelee === true, approach: payload.approach });
    else if (action === 'defend') s.battle = defend(s.battle, payload.stackId);
    else if (action === 'wait') s.battle = battleWait(s.battle, payload.stackId);
    else if (action === 'skip-bonus') s.battle = skipBonus(s.battle, payload.stackId);
    else if (action === 'spell') {
      const spell = data.SPELLS[payload.spell];
      if (!spell) throw new Error('Unsupported spell');
      s.battle = castSpell(s.battle, { ...spell, id: payload.spell }, payload.targetId, s.battle.hero?.pow ?? 0);
    } else if (action === 'auto') s.battle = playOut(s.battle, { spells: Object.entries(data.SPELLS).map(([id, spell]) => ({ ...spell, id })) });
    else if (action === 'retreat') {
      if (payload.confirm !== true) throw new Error('Retreat must be confirmed');
      s.battle = retreat(s.battle);
    }     else throw new Error('Unsupported battle command');
    if (action !== 'retreat' && action !== 'auto') s.battle = passEnemyTurns(s.battle);
  } else if (input.type === 'SETTLE_BATTLE') applyBattleResult(s, data);
  else if (input.type === 'START_DEFENSE_SKIRMISH' || (input.type === 'START_SKIRMISH' && payload.mode === 'defense')) {
    if (s.battle || s.defense) throw new Error('Battle already open');
    if (s.adventure?.pendingEncounter && String(s.adventure.pendingEncounter.status).startsWith('UNRESOLVED')) throw new Error('Unresolved encounter');
    s.defense = createDefense(s, data, {
      practice: 'skirmish',
      waves: 4,
      difficulty: 1 + 0.3 * s.age,
      phase: 'place',
    });
  } else if (input.type === 'START_SKIRMISH') {
    if (s.battle || s.defense) throw new Error('Battle already open');
    if (s.adventure?.pendingEncounter && String(s.adventure.pendingEncounter.status).startsWith('UNRESOLVED')) throw new Error('Unresolved encounter');
    s.battle = createSkirmishBattle(s, data);
  } else if (input.type === 'DEPLOY_BATTLE_STACK') {
    if (!s.battle || s.battle.status !== 'PENDING' || !s.battle.deployment) throw new Error('No deployment setup');
    s.battle = placeDeployment(s.battle, payload.stackId, payload.cell);
  } else if (input.type === 'AUTO_DEPLOY_BATTLE') {
    if (!s.battle || s.battle.status !== 'PENDING' || !s.battle.deployment) throw new Error('No deployment setup');
    s.battle = autoDeploy(s.battle);
  } else if (input.type === 'SWAP_BATTLE_RESERVE') {
    if (!s.battle || s.battle.status !== 'PENDING' || !s.battle.deployment) throw new Error('No deployment setup');
    s.battle = swapBattleReserve(s.battle, payload.reserveId, payload.fieldedId);
  } else if (input.type === 'START_DEPLOYED_BATTLE') {
    if (!s.battle || s.battle.status !== 'PENDING' || !s.battle.deployment) throw new Error('No deployment setup');
    if (s.battle.isBossEncounter) {
      s.story.rivalStats ??= { encounters: 0, defeated: 0, wounds: 0 };
      s.story.rivalStats.encounters += 1;
    }
    s.battle = passEnemyTurns(startDeployedBattle(s.battle));
  } else if (input.type === 'CANCEL_BATTLE_SETUP') {
    if (!s.battle || s.battle.status !== 'PENDING' || !s.battle.deployment) throw new Error('No deployment setup');
    const previousStep = s.battle.deployment.previousTutorialStep;
    s.battle = null;
    if (!s.tutorial.skipped && Number.isInteger(previousStep) && s.tutorial.step === previousStep + 1) s.tutorial.step = previousStep;
  } else if (input.type === 'PREVIEW_DUEL') {
    if (s.battle || s.defense) throw new Error('Battle already open');
    ensureDuelOffer(s, data);
  } else if (input.type === 'START_DUEL') {
    if (s.battle || s.defense) throw new Error('Battle already open');
    if (!s.army.some(stack => stack.count > 0)) throw new Error('No living army stacks');
    const offer = ensureDuelOffer(s, data);
    s.battle = passEnemyTurns(createDuelBattle(s, data, { deploy: true, pack: offer }));
  } else if (input.type === 'START_CHALLENGE') {
    if (s.battle || s.defense) throw new Error('Battle already open');
    if (payload.schema != null && payload.schema !== 1) throw new Error('Unsupported challenge schema.');
    if (payload.scenarioId != null && payload.scenarioId !== 'duel-v1') throw new Error('Unsupported challenge scenario.');
    const label = payload.label ?? payload.code;
    s.battle = passEnemyTurns(createChallengeBattle(payload.seed, label));
  } else if (input.type === 'START_SIEGE') {
    if (s.battle || s.defense) throw new Error('Battle already open');
    const waves = 5 + Math.min(3, s.age);
    const difficulty = 1 + 0.35 * s.age + 0.1 * (s.campaign?.cleared || 0);
    s.defense = createDefense(s, data, { practice: 'siege', waves, difficulty, phase: 'place' });
    s.defense.baseReward = { gold: Math.round(150 * difficulty), food: Math.round(100 * difficulty) };
    s.defense.reward = withSpoils(s.story.flags || {}, s.defense.baseReward);
    s.defense.spoilsApplied = true;
    s.defense.boss = true;
  } else if (input.type === 'START_ENDLESS') {
    if (s.battle || s.defense) throw new Error('Battle already open');
    s.defense = createDefense(s, data, { practice: 'endless', waves: 3, phase: 'place' });
  } else if (input.type === 'DEFENSE') {
    if (!s.defense || s.defense.status !== 'ACTIVE') throw new Error('No active defense');
    s.defense = advanceDefense(s.defense, payload.dt ?? 0, { paused: payload.paused === true, speed: payload.speed });
  } else if (input.type === 'DEPLOY_DEFENSE' || input.type === 'DEPLOY_DEFENSE_HERO') {
    if (!s.defense || !['PREP', 'ACTIVE'].includes(s.defense.status)) throw new Error('No active defense');
    const gold = s.resources.gold;
    s.defense = deployHero(s.defense, heroStats(s, data).atk * 3, payload.siteId ?? null);
    if (s.resources.gold !== gold) throw new Error('Deployment fee');
  } else if (input.type === 'DEPLOY_ARMY' || input.type === 'DEPLOY_DEFENSE_STACK') {
    if (!s.defense || !['PREP', 'ACTIVE'].includes(s.defense.status)) throw new Error('No active defense');
    const stack = s.army.find(item => item.id === payload.stackId);
    if (!stack) throw new Error('Unknown army stack');
    const gold = s.resources.gold;
    s.defense = deployArmy(s.defense, stack, payload.siteId ?? null);
    if (s.resources.gold !== gold) throw new Error('Deployment fee');
  } else if (input.type === 'DEPLOY_DEFENSE_TOWER') {
    if (!s.defense) throw new Error('No active defense');
    s.defense = placeTower(s.defense, payload.towerId, payload.siteId);
  } else if (input.type === 'PICKUP_DEFENSE_PIECE') {
    if (!s.defense) throw new Error('No active defense');
    s.defense = pickupDefensePiece(s.defense, { kind: payload.kind, id: payload.id });
  } else if (input.type === 'REPOSITION_DEFENSE_PIECE') {
    if (!s.defense) throw new Error('No active defense');
    s.defense = repositionDefensePiece(s.defense, { kind: payload.kind, id: payload.id }, payload.siteId ?? null);
  } else if (input.type === 'AUTO_PLACE_DEFENSE') {
    if (!s.defense || (s.defense.status !== 'PREP' && !(s.defense.status === 'ACTIVE' && s.defense.phase === 'place'))) {
      throw new Error('Can only auto-place during placement');
    }
    const eligibleStacks = s.army.filter(stack => stack.count > 0 && !(s.defense.retiredArmies?.[stack.id]?.hp <= 0));
    s.defense = autoPlaceDefense(s.defense, {
      heroDamage: heroStats(s, data).atk * 3,
      heroSiteId: payload.heroSiteId ?? null,
      stacks: eligibleStacks,
      armySiteIds: Array.isArray(payload.armySiteIds) ? payload.armySiteIds : [],
    });
  } else if (input.type === 'BEGIN_DEFENSE_WAVE') {
    if (!s.defense) throw new Error('No active defense');
    s.defense = beginDefenseWave(s.defense);
  } else if (input.type === 'DEFENSE_CAST') {
    if (!s.defense || s.defense.status !== 'ACTIVE' || !s.defense.heroDeployed) throw new Error('No deployed hero');
    const stats = heroStats(s, data);
    const damage = stats.pow * 4 + s.hero.level * 6;
    if (s.defense.practice === 'skirmish') {
      s.defense = castDefense(s.defense, damage, payload, { manaCost: 40 });
    } else {
      if (s.hero.mana < 40) throw new Error('Not enough mana');
      const next = castDefense(s.defense, damage, payload);
      s.hero.mana -= 40;
      s.defense = next;
    }
  } else if (input.type === 'EARLY_CALL') {
    if (!s.defense) throw new Error('No active defense');
    const gold = s.resources.gold;
    s.defense = earlyCall(s.defense);
    s.resources.gold = gold + 25 * (s.age + 1);
  } else if (input.type === 'RETREAT_DEFENSE') {
    if (!s.defense || !['PREP', 'ACTIVE'].includes(s.defense.status)) throw new Error('No active defense');
    if (payload.confirm !== true) throw new Error('Retreat must be confirmed');
    s.defense = retreatDefense(s.defense);
  } else if (input.type === 'SETTLE_DEFENSE') settleDefense(s, data);
  else if (input.type === 'END_DAY') {
    endDay(s, data);
    if (s.adventure) {
      s.adventure.moves = dailyMoves(s, data);
      syncActiveAdventure(s);
    }
  } else if (input.type === 'SPEND_POINT') {
    if (s.hero.points < 1 || !PRIMARIES.includes(payload.stat)) throw new Error('No spendable point');
    s.hero.points -= 1;
    s.hero.bonus[payload.stat] += 1;
    if (payload.stat === 'kno') s.hero.mana = manaMax(s, data);
  } else if (input.type === 'CHOOSE_SKILL') {
    const offer = s.hero.offers.find(item => !item.chosen && !item.declined);
    if (!offer || !offer.choices.includes(payload.skill) || s.hero.skills[payload.skill] >= 3) throw new Error('Invalid skill offer');
    s.hero.skills[payload.skill] += 1;
    offer.chosen = payload.skill;
    if (offer.source === 'adventure-shrine') {
      const targetAdventure = (offer.regionId && s.adventureRegions?.[offer.regionId]) || s.adventure;
      if (targetAdventure && !targetAdventure.claimedSites.includes('shrine')) targetAdventure.claimedSites.push('shrine');
      if (s.adventure && (!offer.regionId || offer.regionId === s.adventureWorldId) && !s.adventure.claimedSites.includes('shrine')) {
        s.adventure.claimedSites.push('shrine');
      }
    }
    syncActiveAdventure(s);
  } else if (input.type === 'DECLINE_SKILL') {
    const offer = s.hero.offers.find(item => !item.chosen && !item.declined);
    if (!offer) throw new Error('Invalid skill offer');
    offer.declined = true;
    if (offer.source === 'adventure-shrine') {
      const targetAdventure = (offer.regionId && s.adventureRegions?.[offer.regionId]) || s.adventure;
      if (targetAdventure && !targetAdventure.claimedSites.includes('shrine')) targetAdventure.claimedSites.push('shrine');
      if (s.adventure && (!offer.regionId || offer.regionId === s.adventureWorldId) && !s.adventure.claimedSites.includes('shrine')) {
        s.adventure.claimedSites.push('shrine');
      }
    }
    syncActiveAdventure(s);
  } else if (input.type === 'OFFER_DWELLING') {
    // One offer per creature type at this site. Cancel keeps the open terms and does not reroll.
    if (!atDwelling(s)) throw new Error('Not at the dwelling');
    if (s.dwelling && !s.dwelling.claimed) {
      if (payload.type && payload.type !== s.dwelling.type) throw new Error('Offer already open');
    } else {
      if (s.dwellingHistory.some(row => row.type === payload.type)) throw new Error('Dwelling type already offered');
      const terms = dwellingTerms(s.story.flags || {});
      if (!dwellingPool(data, s.age).includes(payload.type)) throw new Error('Invalid dwelling tier');
      const offer = { id: `dwelling:dwelling:${payload.type}`, siteId: 'dwelling', type: payload.type, count: terms.count, multiplier: terms.multiplier, claimed: false, regionId: s.adventureWorldId };
      s.dwelling = offer;
      s.dwellingHistory.push({ ...offer });
    }
  } else if (input.type === 'CANCEL_DWELLING') {
    if (!s.dwelling || s.dwelling.claimed) throw new Error('No dwelling offer');
  } else if (input.type === 'CLAIM_DWELLING') {
    if (!s.dwelling || s.dwelling.claimed) throw new Error('No dwelling offer');
    if (s.dwelling.regionId && s.dwelling.regionId !== s.adventureWorldId) throw new Error('Dwelling offer belongs to another region');
    if (s.army.length >= armyCapacity(s)) throw new Error('Army capacity');
    if (!atDwelling(s)) throw new Error('Not at the dwelling');
    if (!dwellingPool(data, s.age).includes(s.dwelling.type)) throw new Error('Invalid dwelling tier');
    const payment = dwellingCost(data, s.dwelling.type, s.dwelling.multiplier);
    pay(s, payment);
    s.army.push({ id: `army-${input.id}`, kind: 'creature', type: s.dwelling.type, age: s.age, count: s.dwelling.count, rank: 0, xp: 0 });
    s.dwelling.claimed = true;
    const row = s.dwellingHistory.find(item => item.type === s.dwelling.type);
    if (row) {
      row.claimed = true;
      row.payment = payment;
      row.transactionId = input.id;
    }
  } else if (input.type === 'SETTINGS') {
    const music = payload.music ?? s.settings.music;
    const sfx = payload.sfx ?? s.settings.sfx;
    if (!Number.isFinite(music) || !Number.isFinite(sfx) || music < 0 || music > 1 || sfx < 0 || sfx > 1) throw new Error('Invalid audio setting');
    s.settings = { music, sfx, reducedMotion: Boolean(payload.reducedMotion) };
  } else if (input.type === 'TUTORIAL_SKIP') s.tutorial.skipped = true;
  else if (input.type === 'TUTORIAL_REVIEW') s.tutorial.skipped = false;
  else throw new Error('Unsupported command');
  tutorial(s, input, defenseWasMeaningful);
  s.settledTransactions[input.id] = fingerprint; s.revision++;
  validate(s, data); return s;
}

/**
 * Derives the TacticalEncounterContext contract from adventure map coordinates and world metadata.
 * Strictly satisfies PROJECT.md § Interface Contracts.
 *
 * @param {string|object} worldId - World ID string (e.g. 'grasslands') or campaign state object.
 * @param {[number, number]} cell - Adventure map [x, y] coordinates of the encounter.
 * @param {[number, number]} [heroOrigin] - Approach direction coordinates [ox, oy].
 * @param {object} [state=null] - Optional campaign state.
 * @param {object} [data=null] - Optional reference data.
 * @returns {object}
 */
export function getAdventureEncounterContext(worldId, cell, heroOrigin = null, state = null, data = null) {
  if (typeof worldId === 'object' && worldId !== null && !Array.isArray(worldId)) {
    state = worldId;
    worldId = state.adventureWorldId || DEFAULT_ADVENTURE_WORLD_ID;
  }

  const world = adventureWorlds.find(w => w.id === worldId) || adventureWorlds[0];
  const actualWorldId = world.id;
  const seed = state?.seed ?? 1000;
  const geometry = adventureGeometry(actualWorldId, seed);
  const normCell = Array.isArray(cell) && cell.length === 2
    ? [Math.floor(Number(cell[0])), Math.floor(Number(cell[1]))]
    : [0, 0];
  const normOrigin = Array.isArray(heroOrigin) && heroOrigin.length === 2
    ? [Math.floor(Number(heroOrigin[0])), Math.floor(Number(heroOrigin[1]))]
    : [normCell[0], Math.min(geometry.rows - 1, normCell[1] + 1)];

  const guardKey = `${normCell[0]},${normCell[1]}`;
  const encounterId = `encounter-${actualWorldId}-${guardKey}`;

  // 1. Terrain Mask Lookup
  const masks = world.geometry?.terrainMasks ?? world.terrainMasks ?? {};
  const inMask = (maskName, [x, y]) => (masks[maskName] ?? []).some(([mx, my]) => mx === x && my === y);

  // 2. Canonical Biome Resolution (plains | ruins | desert | snow | forest | hills | swamp | waste)
  let biome = 'plains';
  if (inMask('lava', normCell)) {
    biome = 'waste';
  } else if (inMask('bog', normCell)) {
    biome = 'swamp';
  } else if (inMask('cliff', normCell)) {
    biome = 'hills';
  } else {
    const rawTerrain = world.defaultTerrain ?? world.geometry?.defaultTerrain ?? 'plains';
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
      ash: 'waste'
    };
    biome = TERRAIN_TO_BIOME[rawTerrain] || 'plains';
  }

  // Check proximity to Ancient Ruins site
  const nearRuin = (geometry.sites ?? []).some(s => s.id === 'ruin' && (Math.abs(s.approach[0] - normCell[0]) + Math.abs(s.approach[1] - normCell[1])) <= 1);
  if (nearRuin && biome === 'plains') biome = 'ruins';

  // 3. Weather Resolution (clear | rain | fog | storm | blizz | sand | heat)
  const BIOME_DEFAULT_WEATHER = {
    plains: 'clear',
    snow: 'blizz',
    swamp: 'fog',
    desert: 'sand',
    waste: 'heat',
    forest: 'rain',
    hills: 'storm',
    ruins: 'fog'
  };
  const weather = state?.weather && ['clear', 'rain', 'fog', 'storm', 'blizz', 'sand', 'heat'].includes(state.weather)
    ? state.weather
    : (BIOME_DEFAULT_WEATHER[biome] || 'clear');

  // 4. Surrounding Tiles Geography
  const cardinals = [
    [normCell[0], normCell[1] - 1],
    [normCell[0] - 1, normCell[1]],
    [normCell[0] + 1, normCell[1]],
    [normCell[0], normCell[1] + 1]
  ];

  const waterAdjacent = cardinals.some(c => inMask('water', c));

  const bridges = geometry.bridges ?? world.geometry?.bridges ?? [];
  const onBridge = bridges.some(b =>
    (b.cells ?? []).some(([bx, by]) => (bx === normCell[0] && by === normCell[1]) || (bx === normOrigin[0] && by === normOrigin[1]))
    || (b.approaches ?? []).some(([ax, ay]) => ax === normCell[0] && ay === normCell[1])
  );
  const riverCrossing = onBridge || (waterAdjacent && inMask('water', normOrigin));

  const cliffAdjacent = cardinals.some(c => inMask('cliff', c)) || inMask('cliff', normCell);

  const hasForest = inMask('forest', normCell) || cardinals.some(c => inMask('forest', c));
  const forestAdjacent = biome === 'forest' || hasForest || (geometry.obstacles ?? []).some(([ox, oy]) => cardinals.some(([cx, cy]) => cx === ox && cy === oy));

  const sites = geometry.sites ?? [];
  const isStronghold = sites.some(s => {
    if (!['town', 'capital', 'fortress', 'outpost-fort'].includes(s.id) && s.type !== 'town') return false;
    const [ax, ay] = s.approach ?? [-999, -999];
    const dist = Math.abs(ax - normCell[0]) + Math.abs(ay - normCell[1]);
    const inRect = s.rect && normCell[0] >= s.rect[0] && normCell[0] < s.rect[0] + s.rect[2] && normCell[1] >= s.rect[1] && normCell[1] < s.rect[1] + s.rect[3];
    return dist <= 1 || inRect;
  });

  // 5. Enemy Pack Derivation
  let rawPack = state?.adventure?.encounterPacks?.[guardKey];
  if (!rawPack && state?.adventure?.pendingEncounter?.cell?.[0] === normCell[0] && state?.adventure?.pendingEncounter?.cell?.[1] === normCell[1]) {
    rawPack = state.adventure.pendingEncounter.pack;
  }
  if (!rawPack) {
    const age = state?.age ?? 0;
    const forkState = state ?? { seed, age };
    if (data) {
      rawPack = deterministicGuardPack(forkState, data, actualWorldId, guardKey);
    } else {
      rawPack = {
        id: `pack-${actualWorldId}-${guardKey}`,
        tier: 2,
        stacks: [
          { id: 's0', kind: 'creature', type: 'wolf', count: 4 + age * 2, rank: 0 },
          { id: 's1', kind: 'creature', type: 'bandit', count: 3 + age, rank: 0 }
        ]
      };
    }
  }

  // Tier 1 to 7 derivation
  let tier = 1;
  if (rawPack.tier && Number.isInteger(rawPack.tier)) {
    tier = Math.max(1, Math.min(7, rawPack.tier));
  } else if (rawPack.stacks?.[0]?.type && (data?.NATURAL_ENEMIES?.[rawPack.stacks[0].type]?.t != null || naturalEnemies[rawPack.stacks[0].type]?.t != null || data?.CREATURES?.[rawPack.stacks[0].type]?.t != null)) {
    const tVal = data?.NATURAL_ENEMIES?.[rawPack.stacks[0].type]?.t ?? naturalEnemies[rawPack.stacks[0].type]?.t ?? data?.CREATURES?.[rawPack.stacks[0].type]?.t;
    tier = Math.max(1, Math.min(7, tVal));
  } else {
    tier = Math.max(1, Math.min(7, (state?.age ?? 0) + 1));
  }

  const enemyPack = {
    id: rawPack.id || `pack-${actualWorldId}-${guardKey}`,
    tier,
    stacks: (rawPack.stacks || []).map((stack, idx) => ({
      id: stack.id || `stack-${idx}`,
      kind: stack.kind || 'creature',
      type: stack.type || 'creature',
      count: stack.count || 1,
      rank: stack.rank ?? 0
    }))
  };

  return {
    encounterId,
    worldId: actualWorldId,
    cell: normCell,
    origin: normOrigin,
    biome,
    weather,
    surroundingTiles: {
      waterAdjacent,
      riverCrossing,
      cliffAdjacent,
      forestAdjacent,
      isStronghold
    },
    enemyPack
  };
}
