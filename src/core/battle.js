// Positioned tactical commands. Scalar damage stays in mechanics.js.
// Auto combat calls these same predicates. Positive morale grants one bonus action.
import contract from '../data/implementation-contract.json' with { type: 'json' };
import {
  DEFAULT_ALLIED_8_ANCHORS,
  DEFAULT_ENEMY_8_ANCHORS,
  exportTacticalContext,
  generateBattlefieldArena,
  validateBattlefieldArena,
} from './battlefield-generator.js';
import { applyDamage, calcDamage, duelReward, LONG_RANGE_FULL_DISTANCE, makePack, MORALE_COEFFICIENT, previewRetaliation, unitStats } from './mechanics.js';
import { draw, drawInt } from './rng.js';
import { battleMorale, clampMorale, heroStats, spellEffect } from './rules.js';

const geo = contract.geometry.tactical;
export const BOARD = { cols: geo.cols, rows: geo.rows };
export const VAST_BOARD = { cols: 18, rows: 12 };
export const COMMANDER = [Math.floor(geo.anchors.commander[0]), Math.floor(geo.anchors.commander[1])];
const ALLIED_CELLS = ['L1', 'L2', 'L3'].map(id => [Math.floor(geo.anchors[id][0]), Math.floor(geo.anchors[id][1])]);
const ENEMY_CELLS = ['R1', 'R2', 'R3'].map(id => [Math.floor(geo.anchors[id][0]), Math.floor(geo.anchors[id][1])]);
const ALLIED_DEPLOYMENT = geo.deployment.allied;
const ENEMY_DEPLOYMENT = geo.deployment.enemy;
const river = new Set(geo.blocked.map(([x, y]) => `${x},${y}`));
for (const crossing of geo.bridges) for (const [x, y] of crossing.cells) river.delete(`${x},${y}`);
const obstacles = new Set((geo.obstacles ?? []).map(([x, y]) => `${x},${y}`));
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function clone(value) { return structuredClone(value); }
function key(x, y) { return `${x},${y}`; }
function living(stacks, side) {
  return stacks.filter(stack => stack.side === side && !stack.dead && stack.count > 0);
}
function hard(x, y) { return river.has(key(x, y)) || obstacles.has(key(x, y)); }
function insideZone(x, y, zone) {
  return x >= zone[0] && y >= zone[1] && x < zone[0] + zone[2] && y < zone[1] + zone[3];
}

export function battleGeometry(battle) {
  const arena = battle?.arena;
  if (arena && typeof arena === 'object') {
    const bridgeSet = new Set();
    for (const bridge of arena.bridges ?? []) {
      for (const [bx, by] of bridge.cells ?? []) bridgeSet.add(key(bx, by));
    }
    const blockedSet = new Set();
    for (const [bx, by] of arena.blocked ?? []) {
      const k = key(bx, by);
      if (!bridgeSet.has(k)) blockedSet.add(k);
    }
    const obstacleSet = new Set();
    const tallObstacleSet = new Set();
    for (const obs of arena.obstacles ?? []) {
      const coord = Array.isArray(obs) ? obs : obs?.coord;
      if (!Array.isArray(coord) || coord.length !== 2) continue;
      const k = key(coord[0], coord[1]);
      obstacleSet.add(k);
      if ((obs?.height ?? 1) >= 2) tallObstacleSet.add(k);
    }
    const allied = arena.deployment?.allied ?? { x: 0, y: 0, w: 4, h: 12 };
    const enemy = arena.deployment?.enemy ?? { x: 14, y: 0, w: 4, h: 12 };
    return {
      cols: arena.cols ?? VAST_BOARD.cols,
      rows: arena.rows ?? VAST_BOARD.rows,
      commander: null,
      alliedZone: [allied.x, allied.y, allied.w, allied.h],
      enemyZone: [enemy.x, enemy.y, enemy.w, enemy.h],
      maxStacks: 16,
      maxMovable: 8,
      isHard: (x, y) => blockedSet.has(key(x, y)) || obstacleSet.has(key(x, y)),
      tallObstacleSet,
    };
  }
  return {
    cols: BOARD.cols,
    rows: BOARD.rows,
    commander: COMMANDER,
    alliedZone: ALLIED_DEPLOYMENT,
    enemyZone: ENEMY_DEPLOYMENT,
    maxStacks: 6,
    maxMovable: 3,
    isHard: hard,
    tallObstacleSet: new Set(),
  };
}

export function hasLineOfSight(battle, origin, target) {
  if (!battle?.arena) return true;
  const g = battleGeometry(battle);
  if (g.tallObstacleSet.size === 0) return true;
  const x0 = Array.isArray(origin) ? origin[0] : origin?.x;
  const y0 = Array.isArray(origin) ? origin[1] : origin?.y;
  const x1 = Array.isArray(target) ? target[0] : target?.x;
  const y1 = Array.isArray(target) ? target[1] : target?.y;
  if (!Number.isInteger(x0) || !Number.isInteger(y0) || !Number.isInteger(x1) || !Number.isInteger(y1)) return true;
  if (origin?.elevated === true) return true;

  let cx = x0;
  let cy = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (cx !== x1 || cy !== y1) {
    if ((cx !== x0 || cy !== y0) && g.tallObstacleSet.has(key(cx, cy))) {
      return false;
    }
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return true;
}

export function chebyshev(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export function effectiveSpeed(stack, context = null) {
  const bonus = (stack.hasteCounter > 0 ? 3 : 0) - (stack.slowCounter > 0 ? 3 : 0);
  const heroSpdBon = stack.side === 'p' ? (context?.hero?.spdBon || 0) : 0;
  const envPenalty = Math.max(0, context?.arena?.modifiers?.moveMinus ?? context?.modifiers?.moveMinus ?? 0);
  return Math.max(1, stack.spd + bonus + heroSpdBon - envPenalty);
}

function stackById(battle, id) {
  const stack = battle.stacks.find(item => item.id === id);
  if (!stack) throw new Error('Unknown stack');
  return stack;
}

export function activeStackId(battle) {
  return battle.queue.find(id => {
    const stack = battle.stacks.find(item => item.id === id);
    return stack && !stack.dead && !stack.acted;
  });
}

function occupied(battle, x, y, selfId) {
  return battle.stacks.some(stack => stack.id !== selfId && !stack.dead && stack.count > 0 && stack.x === x && stack.y === y);
}

function enterable(battle, x, y, stack, geom = null) {
  const g = geom ?? battleGeometry(battle);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= g.cols || y >= g.rows) return false;
  if (g.commander && x === g.commander[0] && y === g.commander[1]) return false;
  if (occupied(battle, x, y, stack.id)) return false;
  if (g.isHard(x, y) && !(stack.fly > 0)) return false;
  return true;
}

export function legalMoves(battle, id) {
  const stack = stackById(battle, id);
  if (battle.status !== 'ACTIVE' || activeStackId(battle) !== id || stack.dead || stack.x == null) return [];
  const g = battleGeometry(battle);
  const flyer = stack.fly > 0;
  const speed = effectiveSpeed(stack, battle);
  const best = new Map([[key(stack.x, stack.y), 0]]);
  const queue = [[stack.x, stack.y]];
  while (queue.length) {
    const [x, y] = queue.shift();
    const cost = best.get(key(x, y));
    if (cost >= speed) continue;
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!enterable(battle, nx, ny, stack, g)) continue;
      if (dx !== 0 && dy !== 0 && !flyer && (!enterable(battle, x + dx, y, stack, g) || !enterable(battle, x, y + dy, stack, g))) continue;
      const nextKey = key(nx, ny);
      const nextCost = cost + 1;
      if (best.has(nextKey) && best.get(nextKey) <= nextCost) continue;
      best.set(nextKey, nextCost);
      queue.push([nx, ny]);
    }
  }
  const cells = [];
  for (const [cell, cost] of best) {
    if (cost < 1) continue;
    const [x, y] = cell.split(',').map(Number);
    if (g.isHard(x, y)) continue;
    cells.push([x, y]);
  }
  return cells;
}

export function meleeApproaches(battle, attackerId, defenderId) {
  const attacker = stackById(battle, attackerId);
  const defender = stackById(battle, defenderId);
  if (chebyshev(attacker, defender) === 1) return [null];
  return legalMoves(battle, attackerId).filter(cell => chebyshev({ x: cell[0], y: cell[1] }, defender) === 1);
}

export const COMPACT_LONG_RANGE_FULL_DISTANCE = 4;

const COMPACT_RANGED_MAP = {
  'role:ranged': { rescaled: 18, compact: 6 },
  'creature:bandit': { rescaled: 14, compact: 5 },
  'creature:drone': { rescaled: 18, compact: 8 },
};

export function compactShootRange(unit, rawRng = unit?.rng) {
  if (!(rawRng > 0)) return 0;
  const spec = COMPACT_RANGED_MAP[`${unit?.kind}:${unit?.type}`];
  if (spec && rawRng === spec.rescaled) return spec.compact;
  return rawRng > 8 ? Math.max(1, Math.round(rawRng / 3)) : rawRng;
}

export function shootRange(battle, attacker) {
  if (!(attacker?.rng > 0)) return 0;
  return battle?.arena ? attacker.rng : compactShootRange(attacker);
}

export function isLongRangeShot(battle, attacker, defender) {
  if (!attacker || !defender || attacker.x == null || defender.x == null) return false;
  const fullDistance = battle?.arena ? LONG_RANGE_FULL_DISTANCE : COMPACT_LONG_RANGE_FULL_DISTANCE;
  return chebyshev(attacker, defender) > fullDistance;
}

export function canShoot(battle, attacker, defender) {
  if (!attacker || !defender || attacker.dead || defender.dead || attacker.side === defender.side) return false;
  const range = shootRange(battle, attacker);
  if (range <= 0 || attacker.shots <= 0) return false;
  if (attacker.x == null || defender.x == null) return !battle?.positioned;
  return chebyshev(attacker, defender) <= range;
}

export function legalTargets(battle, id) {
  const attacker = stackById(battle, id);
  const enemies = living(battle.stacks, attacker.side === 'p' ? 'e' : 'p');
  const melee = [];
  const ranged = [];
  for (const enemy of enemies) {
    if (meleeApproaches(battle, id, enemy.id).length) melee.push(enemy.id);
    if (canShoot(battle, attacker, enemy)) ranged.push(enemy.id);
  }
  return { melee, ranged, moves: legalMoves(battle, id) };
}

export function legalDeploymentCells(battle, id) {
  if (battle?.status !== 'PENDING' || !battle.deployment?.movableIds?.includes(id)) return [];
  const stack = stackById(battle, id);
  if (stack.side !== 'p' || stack.dead || stack.count <= 0) return [];
  const g = battleGeometry(battle);
  const zone = g.alliedZone;
  const rawTactics = battle?.hero?.skills?.tactics ?? 0;
  const tactics = Number.isInteger(rawTactics) ? Math.max(0, Math.min(3, rawTactics)) : 0;
  const cells = [];
  if (!battle?.arena) {
    // 7x10 compact board: rank 0 -> [1,9], [2,9], [0,8]; rank 1..3 -> rows (9-rank)..9 minus [0,9]
    const minRow = tactics === 0 ? 8 : Math.max(zone[1], 9 - tactics);
    for (let y = zone[1] + zone[3] - 1; y >= minRow; y--) {
      for (let x = zone[0]; x < zone[0] + zone[2]; x++) {
        if (tactics === 0 && y === 8 && x !== 0) continue;
        if (insideZone(x, y, zone) && !g.isHard(x, y) && enterable(battle, x, y, stack, g)) cells.push([x, y]);
      }
    }
    return cells;
  }
  const maxCol = Math.min(zone[0] + zone[2] - 1, zone[0] + tactics);
  for (let x = zone[0]; x <= maxCol; x++) {
    for (let y = zone[1]; y < zone[1] + zone[3]; y++) {
      if (insideZone(x, y, zone) && !g.isHard(x, y) && enterable(battle, x, y, stack, g)) cells.push([x, y]);
    }
  }
  return cells;
}

export function placeDeployment(battle, id, cell) {
  if (!Array.isArray(cell) || cell.length !== 2 || !legalDeploymentCells(battle, id).some(([x, y]) => x === cell[0] && y === cell[1])) {
    throw new Error('Illegal deployment cell');
  }
  const next = clone(battle);
  const stack = stackById(next, id);
  [stack.x, stack.y] = cell;
  if (!next.deployment.placedIds.includes(id)) next.deployment.placedIds.push(id);
  validateBattle(next);
  return next;
}

export function autoDeploy(battle) {
  if (battle?.status !== 'PENDING' || !battle.deployment) throw new Error('No deployment setup');
  let next = clone(battle);
  const anchors = Array.isArray(next.arena?.alliedAnchors) ? next.arena.alliedAnchors : [];
  for (const id of next.deployment.movableIds) {
    if (next.deployment.placedIds.includes(id)) continue;
    const legal = legalDeploymentCells(next, id);
    if (!legal.length) throw new Error(`No legal deployment cell for ${id}`);
    const preferred = anchors.find(([ax, ay]) => legal.some(([lx, ly]) => lx === ax && ly === ay));
    next = placeDeployment(next, id, preferred ?? legal[0]);
  }
  return next;
}

export function swapBattleReserve(battle, reserveId, fieldedId) {
  if (!battle || battle.status !== 'PENDING' || !battle.deployment) throw new Error('No deployment setup');
  if (typeof reserveId !== 'string' || !reserveId || typeof fieldedId !== 'string' || !fieldedId) {
    throw new Error('Invalid reserve selection');
  }
  const reserves = Array.isArray(battle.reserves) ? battle.reserves : [];
  const reserveIndex = reserves.findIndex(item => item.id === reserveId || item.campaignId === reserveId || item.sourceId === reserveId);
  if (reserveIndex < 0) throw new Error('Unknown reserve formation');
  const fieldedIndex = battle.stacks.findIndex(item => item.side === 'p'
    && battle.deployment.movableIds.includes(item.id)
    && (item.id === fieldedId || item.campaignId === fieldedId || item.sourceId === fieldedId));
  if (fieldedIndex < 0) throw new Error('Unknown fielded formation');

  const next = clone(battle);
  const incoming = normalizeReserve(next.reserves[reserveIndex]);
  const outgoing = normalizeReserve(next.stacks[fieldedIndex]);
  next.stacks[fieldedIndex] = incoming;
  next.reserves[reserveIndex] = outgoing;
  next.deployment.movableIds = next.deployment.movableIds.map(id => (id === outgoing.id ? incoming.id : id));
  next.deployment.placedIds = next.deployment.placedIds.filter(id => id !== outgoing.id);

  const incomingKey = incoming.sourceId ?? incoming.campaignId ?? incoming.id;
  const outgoingKey = outgoing.sourceId ?? outgoing.campaignId ?? outgoing.id;
  if (Array.isArray(next.unfielded)) {
    const idx = next.unfielded.findIndex(id => id === incomingKey || id === incoming.id);
    if (idx >= 0) next.unfielded[idx] = outgoingKey;
    else next.unfielded.push(outgoingKey);
  } else {
    next.unfielded = [outgoingKey];
  }
  validateBattle(next);
  return next;
}

export function startDeployedBattle(battle) {
  if (battle?.status !== 'PENDING' || !battle.deployment) throw new Error('No deployment setup');
  const { movableIds, placedIds } = battle.deployment;
  if (movableIds.some(id => !placedIds.includes(id))) throw new Error('Place every formation before starting');
  for (const id of movableIds) {
    const stack = stackById(battle, id);
    const legal = legalDeploymentCells(battle, id);
    if (!legal.some(([lx, ly]) => lx === stack.x && ly === stack.y)) {
      throw new Error('Illegal deployment cell');
    }
  }
  const next = clone(battle);
  delete next.deployment;
  next.status = 'ACTIVE';
  next.round = 1;
  next.queue = turnOrder(next);
  validateBattle(next);
  return next;
}

/** Complete melee transaction: adjacent strikes omit approach; reachable strikes include one legal cell. */
export function meleeCommand(battle, attackerId, defenderId) {
  const approaches = meleeApproaches(battle, attackerId, defenderId);
  if (!approaches.length) throw new Error('No melee approach');
  const approach = approaches.find(cell => Array.isArray(cell)) ?? null;
  return {
    action: 'strike',
    stackId: attackerId,
    targetId: defenderId,
    forceMelee: true,
    ...(approach ? { approach } : {}),
  };
}

function finiteCounter(stack, name) {
  const value = stack[name] ?? 0;
  if (!Number.isInteger(value) || value < 0) throw new Error('Invalid battle effect');
}

export function calculateFirstAidRecovery(battle, firstAidLevel = null) {
  const rawSkill = firstAidLevel ?? battle?.hero?.skills?.firstaid ?? 0;
  const level = Number.isInteger(rawSkill) ? Math.max(0, Math.min(3, rawSkill)) : 0;
  const rate = [0, 0.15, 0.3, 0.45][level] || 0;
  const winner = battle?.outcome?.winner ?? null;
  const canRecover = winner === 'p';
  const stacks = [];
  let totalInitial = 0;
  let totalSurvivorsBefore = 0;
  let totalLosses = 0;
  let totalRecovered = 0;
  let totalFinalCount = 0;

  for (const stack of battle?.stacks ?? []) {
    if (stack.side !== 'p') continue;
    const initialCount = stack.initialCount ?? stack.maxCount ?? stack.count;
    const survivors = Math.max(0, stack.count);
    const losses = Math.max(0, initialCount - survivors);
    const recovered = canRecover ? Math.min(losses, Math.round(losses * rate)) : 0;
    const finalCount = Math.min(initialCount, survivors + recovered);
    totalInitial += initialCount;
    totalSurvivorsBefore += survivors;
    totalLosses += losses;
    totalRecovered += recovered;
    totalFinalCount += finalCount;
    stacks.push({
      id: stack.id,
      campaignId: stack.campaignId ?? null,
      kind: stack.kind,
      type: stack.type,
      initialCount,
      survivors,
      losses,
      recovered,
      finalCount,
    });
  }

  return {
    winner,
    firstAidLevel: level,
    rate,
    totalInitial,
    totalSurvivorsBefore,
    totalLosses,
    totalRecovered,
    totalFinalCount,
    stacks,
  };
}

export function validateBattle(battle) {
  if (battle == null) return true;
  if (!battle || typeof battle.id !== 'string' || !battle.id) throw new Error('Invalid battle');
  if (!['tactical', 'defense'].includes(battle.kind)) throw new Error('Invalid battle');
  if (!['PENDING', 'ACTIVE', 'RESOLVED'].includes(battle.status)) throw new Error('Invalid battle');
  if (!['campaign', 'skirmish', 'challenge'].includes(battle.practice)) throw new Error('Invalid battle');
  if (battle.settlementVersion != null && (!Number.isInteger(battle.settlementVersion) || battle.settlementVersion < 1)) throw new Error('Invalid battle');
  if (!Number.isInteger(battle.rngState) || battle.rngState < 0 || battle.rngState > 0xffffffff) throw new Error('RNG above 32 bits');
  if (!Number.isFinite(battle.mana) || battle.mana < 0) throw new Error('Negative mana');
  if (!Array.isArray(battle.stacks) || !Array.isArray(battle.queue)) throw new Error('Invalid battle');
  if (battle.round == null || !Number.isInteger(battle.round) || battle.round < 1) throw new Error('Invalid battle');
  if (typeof battle.pendingSettlement !== 'boolean' || typeof battle.settled !== 'boolean') throw new Error('Invalid battle phase');
  if (battle.arena != null) validateBattlefieldArena(battle.arena);
  const g = battleGeometry(battle);
  if (battle.status === 'PENDING') {
    const deployment = battle.deployment;
    const validPractice = battle.practice === 'skirmish' || battle.practice === 'campaign';
    if (!validPractice || !battle.positioned || battle.pendingSettlement || battle.settled || !deployment
      || !Array.isArray(deployment.movableIds) || deployment.movableIds.length < 1 || deployment.movableIds.length > g.maxMovable
      || new Set(deployment.movableIds).size !== deployment.movableIds.length
      || deployment.movableIds.some(id => typeof id !== 'string' || !id)
      || !Array.isArray(deployment.placedIds) || new Set(deployment.placedIds).size !== deployment.placedIds.length
      || deployment.placedIds.some(id => !deployment.movableIds.includes(id))
      || battle.queue.length !== 0
      || (deployment.previousTutorialStep != null && (!Number.isInteger(deployment.previousTutorialStep) || deployment.previousTutorialStep < 0))) {
      throw new Error('Invalid battle deployment');
    }
    for (const id of deployment.movableIds) {
      const stack = battle.stacks.find(item => item.id === id);
      if (!stack || stack.side !== 'p') throw new Error('Invalid battle deployment roster');
      const placed = deployment.placedIds.includes(id);
      if (placed !== (Number.isInteger(stack.x) && Number.isInteger(stack.y))) throw new Error('Invalid battle deployment placement');
    }
    for (const stack of battle.stacks) {
      if (stack.side === 'e' && (!Number.isInteger(stack.x) || !Number.isInteger(stack.y))) throw new Error('Invalid enemy deployment');
      if (stack.side === 'p' && !deployment.movableIds.includes(stack.id)) throw new Error('Invalid battle deployment roster');
    }
  } else if (battle.deployment != null) throw new Error('Invalid battle deployment phase');
  if (battle.pendingSettlement && battle.status !== 'RESOLVED') throw new Error('Invalid battle phase');
  if (battle.status === 'RESOLVED') {
    const winner = battle.outcome?.winner;
    if (!['p', 'e', 'none', 'retreat'].includes(winner)) throw new Error('Invalid battle outcome');
    const players = living(battle.stacks, 'p').length;
    const enemies = living(battle.stacks, 'e').length;
    if (winner === 'p' && enemies) throw new Error('False resolved victory');
    if (winner === 'e' && players) throw new Error('False resolved victory');
    if (winner === 'none' && (players || enemies)) throw new Error('False resolved victory');
    const expectsReward = winner === 'p' && !['skirmish', 'challenge'].includes(battle.practice);
    if (battle.outcome.practice != null && battle.outcome.practice !== battle.practice) throw new Error('Corrupt settlement');
    if (battle.outcome.reward !== expectsReward) throw new Error('Corrupt settlement');
  } else if (battle.outcome != null) throw new Error('Invalid battle outcome');
  const ids = new Set();
  const occupiedCells = new Set();
  let placed = 0;
  let alliedCount = 0;
  let enemyCount = 0;
  for (const stack of battle.stacks) {
    if (ids.has(stack.id) || typeof stack.id !== 'string' || !stack.id) throw new Error('Invalid battle');
    ids.add(stack.id);
    if (!['p', 'e'].includes(stack.side) || !Number.isInteger(stack.count) || stack.count < 0) throw new Error('Invalid battle');
    if (stack.side === 'p') alliedCount += 1;
    else enemyCount += 1;
    if (Boolean(stack.dead) !== (stack.count === 0)) throw new Error('Invalid battle');
    if (!stack.dead && (!Number.isInteger(stack.spd) || stack.spd < 1)) throw new Error('Invalid speed');
    if (!stack.dead && (!Number.isFinite(stack.uhp) || stack.uhp <= 0 || !(stack.top > 0 && stack.top <= stack.uhp))) throw new Error('Invalid hit points');
    if (stack.dead && stack.top != null && stack.top !== 0) throw new Error('Invalid hit points');
    if (!stack.dead) {
      if (!Number.isFinite(stack.dmin) || !Number.isFinite(stack.dmax) || stack.dmin < 0 || stack.dmax < stack.dmin) throw new Error('Invalid damage');
      if (!Number.isInteger(stack.maxCount) || stack.maxCount < 1 || stack.count > stack.maxCount) throw new Error('Invalid maxCount');
      finiteCounter(stack, 'hasteCounter');
      finiteCounter(stack, 'slowCounter');
      finiteCounter(stack, 'blessCounter');
    }
    const unplaced = battle.status === 'PENDING' && battle.deployment?.movableIds.includes(stack.id) && stack.x == null && stack.y == null;
    if (unplaced) continue;
    const positioned = battle.positioned || stack.x != null || stack.y != null;
    if (positioned && !stack.dead) {
      if (!Number.isInteger(stack.x) || !Number.isInteger(stack.y)) throw new Error('Out of bounds position');
      if (stack.x < 0 || stack.y < 0 || stack.x >= g.cols || stack.y >= g.rows) throw new Error('Out of bounds position');
      if (g.commander && stack.x === g.commander[0] && stack.y === g.commander[1]) throw new Error('Commander cell is not a stack cell');
      // Flight may cross obstacles. A saved stack must still finish on a legal cell.
      if (g.isHard(stack.x, stack.y)) throw new Error('Blocked-water flyer destination');
      if (battle.deployment && stack.side === 'p') {
        if (!insideZone(stack.x, stack.y, g.alliedZone)) throw new Error('Outside allied deployment zone');
        if (!legalDeploymentCells(battle, stack.id).some(([lx, ly]) => lx === stack.x && ly === stack.y)) {
          throw new Error('Illegal deployment cell');
        }
      }
      const cell = key(stack.x, stack.y);
      if (occupiedCells.has(cell)) throw new Error('Occupied cell');
      occupiedCells.add(cell);
      placed += 1;
    }
  }
  if (placed > g.maxStacks || (battle.arena && (alliedCount > 8 || enemyCount > 8))) throw new Error('Too many stacks');
  if (battle.reserves != null) {
    if (!Array.isArray(battle.reserves)) throw new Error('Invalid battle reserves');
    for (const reserve of battle.reserves) {
      if (!reserve || typeof reserve.id !== 'string' || !reserve.id || ids.has(reserve.id)) throw new Error('Invalid battle reserves');
      ids.add(reserve.id);
      if (reserve.side !== 'p' || reserve.dead || !Number.isInteger(reserve.count) || reserve.count < 1) throw new Error('Invalid battle reserves');
      if (!Number.isInteger(reserve.spd) || reserve.spd < 1) throw new Error('Invalid speed');
      if (!Number.isFinite(reserve.uhp) || reserve.uhp <= 0 || !(reserve.top > 0 && reserve.top <= reserve.uhp)) throw new Error('Invalid hit points');
      if (!Number.isFinite(reserve.dmin) || !Number.isFinite(reserve.dmax) || reserve.dmin < 0 || reserve.dmax < reserve.dmin) throw new Error('Invalid damage');
      if (!Number.isInteger(reserve.maxCount) || reserve.maxCount < 1 || reserve.count > reserve.maxCount) throw new Error('Invalid maxCount');
      if (reserve.x != null || reserve.y != null) throw new Error('Invalid battle reserves');
    }
  }
  if (battle.status === 'ACTIVE' && battle.queue.length < 1) throw new Error('Empty active queue');
  if (battle.status === 'PENDING' && battle.queue.length !== 0) throw new Error('Invalid pending battle queue');
  const seenQueue = new Set();
  for (const id of battle.queue) {
    if (!ids.has(id) || seenQueue.has(id)) throw new Error('Unknown queue id');
    seenQueue.add(id);
  }
  if (battle.status === 'ACTIVE' && !activeStackId(battle)) throw new Error('Empty active queue');
  if (battle.morale != null && (!Number.isFinite(battle.morale) || battle.morale < -3 || battle.morale > 3)) throw new Error('Invalid morale');
  const pendingBonus = battle.stacks.filter(stack => stack.bonusPending === true);
  if (pendingBonus.length > 1) throw new Error('Invalid morale bonus');
  const bonusId = battle.currentBonusId ?? null;
  if (bonusId != null && typeof bonusId !== 'string') throw new Error('Invalid morale bonus');
  if (battle.status !== 'ACTIVE' && (pendingBonus.length > 0 || bonusId)) throw new Error('Invalid morale bonus');
  if (pendingBonus.length === 1) {
    const stack = pendingBonus[0];
    if (stack.dead || stack.count <= 0 || stack.acted || bonusId !== stack.id || stack.moraleChecked !== true || stack.moraleBonusGranted !== true) throw new Error('Invalid morale bonus');
    if (activeStackId(battle) !== stack.id) throw new Error('Invalid morale bonus');
    if (!Number.isInteger(battle.bonusRound) || battle.bonusRound !== battle.round) throw new Error('Invalid morale bonus');
  } else if (bonusId) throw new Error('Invalid morale bonus');
  for (const stack of battle.stacks) {
    if (stack.moraleChecked != null && typeof stack.moraleChecked !== 'boolean') throw new Error('Invalid morale bonus');
    if (stack.bonusPending != null && typeof stack.bonusPending !== 'boolean') throw new Error('Invalid morale bonus');
    if (stack.moraleBonusGranted != null && typeof stack.moraleBonusGranted !== 'boolean') throw new Error('Invalid morale bonus');
    if (stack.morale != null && (!Number.isFinite(stack.morale) || stack.morale < -3 || stack.morale > 3)) throw new Error('Invalid morale');
    if (stack.moraleMod != null && !Number.isFinite(stack.moraleMod)) throw new Error('Invalid morale');
    if (stack.bonusPending === true && stack.acted === true) throw new Error('Invalid morale bonus');
  }
  return true;
}

function normalize(stack) {
  const maxCount = stack.maxCount ?? stack.initialCount ?? stack.count;
  return {
    ...stack,
    acted: false,
    waited: false,
    retaliated: false,
    defending: false,
    dead: stack.count === 0,
    hasteCounter: stack.hasteCounter || 0,
    slowCounter: stack.slowCounter || 0,
    blessCounter: stack.blessCounter || 0,
    fly: stack.fly || 0,
    dealt: stack.dealt || 0,
    maxCount,
    initialCount: stack.initialCount ?? maxCount,
    shots: stack.shots ?? 0,
    rng: stack.rng ?? 0,
    moraleChecked: false,
    moraleBonusGranted: false,
    bonusPending: false,
    moraleMod: Number.isFinite(stack.moraleMod) ? stack.moraleMod : 0,
  };
}

function normalizeReserve(stack) {
  const out = normalize(stack);
  delete out.x;
  delete out.y;
  return out;
}

export function adoptBattle(battle) {
  if (!battle || typeof battle !== 'object' || !Array.isArray(battle.stacks)) return battle;
  const absent = (owner, key) => owner != null && !Object.prototype.hasOwnProperty.call(owner, key);
  for (const stack of battle.stacks) {
    if (!stack || typeof stack !== 'object') continue;
    if (absent(stack, 'moraleChecked')) stack.moraleChecked = stack.acted === true;
    if (absent(stack, 'moraleBonusGranted')) stack.moraleBonusGranted = false;
    if (absent(stack, 'bonusPending')) stack.bonusPending = false;
    if (absent(stack, 'moraleMod')) stack.moraleMod = 0;
    if (absent(stack, 'initialCount')) stack.initialCount = stack.maxCount ?? stack.count;
  }
  if (absent(battle, 'currentBonusId')) battle.currentBonusId = null;
  if (absent(battle, 'bonusRound')) {
    const pending = battle.stacks.filter(stack => stack && stack.bonusPending === true && stack.moraleBonusGranted === true);
    if (pending.length === 1 && battle.currentBonusId === pending[0].id && Number.isInteger(battle.round)) battle.bonusRound = battle.round;
  }
  if (battle.status === 'PENDING' && battle.deployment && Array.isArray(battle.deployment.placedIds)) {
    for (const id of [...battle.deployment.placedIds]) {
      const stack = battle.stacks.find(item => item && item.id === id);
      if (!stack || !Number.isInteger(stack.x) || !Number.isInteger(stack.y)) continue;
      const legal = legalDeploymentCells(battle, id);
      if (!legal.some(([lx, ly]) => lx === stack.x && ly === stack.y)) {
        if (legal.length > 0) {
          [stack.x, stack.y] = legal[0];
        } else {
          delete stack.x;
          delete stack.y;
          battle.deployment.placedIds = battle.deployment.placedIds.filter(item => item !== id);
        }
      }
    }
  }
  if (battle.status === 'RESOLVED'
    && !Object.hasOwn(battle, 'settlementVersion')
    && battle.pendingSettlement === true
    && battle.settled === false
    && (battle.practice === 'skirmish' || battle.practice === 'challenge')
    && battle.outcome && typeof battle.outcome === 'object' && !Array.isArray(battle.outcome)
    && battle.outcome.winner === 'p'
    && battle.outcome.reward === true
    && (battle.outcome.practice == null || battle.outcome.practice === battle.practice)) {
    const alivePlayers = battle.stacks.filter(stack => stack && stack.side === 'p' && !stack.dead && stack.count > 0).length;
    const aliveEnemies = battle.stacks.filter(stack => stack && stack.side === 'e' && !stack.dead && stack.count > 0).length;
    if (alivePlayers > 0 && aliveEnemies === 0) {
      // Narrow compatibility adoption for pending pre-settlementVersion-2 practice wins (e.g. Round 7b).
      // Practice modes never grant campaign rewards; normalize to reward=false and stamp v2.
      battle.outcome.reward = false;
      battle.outcome.practice = battle.practice;
      battle.settlementVersion = 2;
    }
  }
  return battle;
}

export function turnOrder(battle) {
  const ready = battle.stacks
    .filter(stack => !stack.dead && stack.count > 0)
    .map(stack => ({ id: stack.id, speed: effectiveSpeed(stack, battle), tie: draw(battle) }));
  ready.sort((a, b) => b.speed - a.speed || a.tie - b.tie || (a.id < b.id ? -1 : 1));
  return ready.map(entry => entry.id);
}

export function startBattle(spec) {
  const deployment = spec.deployment ?? null;
  const battle = {
    id: spec.id,
    kind: spec.kind || 'tactical',
    status: deployment ? 'PENDING' : 'ACTIVE',
    practice: spec.practice || 'campaign',
    settlementVersion: 2,
    positioned: spec.positioned === true,
    rngState: spec.rngState >>> 0,
    round: 1,
    stacks: spec.stacks.map(normalize),
    queue: [],
    log: [],
    castThisRound: false,
    wisdom: spec.wisdom || 0,
    mana: spec.mana ?? 0,
    hero: spec.hero ?? null,
    encounterId: spec.encounterId ?? null,
    origin: spec.origin ?? null,
    adventureCell: spec.adventureCell ?? null,
    difficulty: spec.difficulty ?? 1,
    unfielded: spec.unfielded ?? [],
    reserves: Array.isArray(spec.reserves) ? spec.reserves.map(normalizeReserve) : [],
    outcome: null,
    pendingSettlement: false,
    settled: false,
    morale: clampMorale(spec.morale ?? 0),
    currentBonusId: null,
    ...(spec.arena ? { arena: clone(spec.arena) } : {}),
    ...(deployment ? { deployment: {
      movableIds: [...deployment.movableIds],
      placedIds: [],
      ...(deployment.previousTutorialStep != null ? { previousTutorialStep: deployment.previousTutorialStep } : {}),
    } } : {}),
  };
  battle.queue = deployment ? [] : turnOrder(battle);
  validateBattle(battle);
  return battle;
}

export function createVastBattle(spec) {
  let arena = spec.arena ?? null;
  if (!arena) {
    if (spec.context) {
      arena = generateBattlefieldArena(spec.context);
    } else {
      arena = generateBattlefieldArena({
        encounterId: spec.encounterId || spec.id || 'vast-battle',
        worldId: spec.worldId || 'grasslands',
        cell: spec.adventureCell || [5, 5],
        origin: spec.origin || [5, 6],
        biome: spec.biome || 'plains',
        weather: spec.weather || 'clear',
        surroundingTiles: spec.surroundingTiles || {
          waterAdjacent: false,
          riverCrossing: false,
          cliffAdjacent: false,
          forestAdjacent: false,
          isStronghold: false,
        },
        enemyPack: {
          id: 'vast-pack',
          tier: 1,
          stacks: [{ id: 'e0', kind: 'creature', count: 1, rank: 0 }],
        },
      });
    }
  } else {
    validateBattlefieldArena(arena);
  }

  let stacks = [];
  if (Array.isArray(spec.stacks)) {
    let pIdx = 0;
    let eIdx = 0;
    stacks = spec.stacks.map(raw => {
      const s = { ...raw };
      if (s.x == null && s.y == null && !(spec.deployment && s.side === 'p')) {
        const anchor = s.side === 'p'
          ? (arena.alliedAnchors[pIdx++] ?? DEFAULT_ALLIED_8_ANCHORS[0])
          : (arena.enemyAnchors[eIdx++] ?? DEFAULT_ENEMY_8_ANCHORS[0]);
        s.x = anchor[0];
        s.y = anchor[1];
      }
      return s;
    });
  } else {
    const allies = (spec.allies ?? []).slice(0, 8).map((raw, idx) => {
      const anchor = arena.alliedAnchors[idx] ?? DEFAULT_ALLIED_8_ANCHORS[idx];
      return {
        ...raw,
        id: raw.id ?? `p${idx}`,
        side: 'p',
        ...(spec.deployment ? {} : { x: raw.x ?? anchor[0], y: raw.y ?? anchor[1] }),
      };
    });
    const enemies = (spec.enemies ?? []).slice(0, 8).map((raw, idx) => {
      const anchor = arena.enemyAnchors[idx] ?? DEFAULT_ENEMY_8_ANCHORS[idx];
      return {
        ...raw,
        id: raw.id ?? `e${idx}`,
        side: 'e',
        x: raw.x ?? anchor[0],
        y: raw.y ?? anchor[1],
      };
    });
    stacks = [...allies, ...enemies];
  }

  return startBattle({
    ...spec,
    positioned: true,
    arena,
    stacks,
  });
}

function requireTurn(battle, id) {
  if (battle.status !== 'ACTIVE' || activeStackId(battle) !== id) throw new Error('Not this stack\'s turn');
  return stackById(battle, id);
}

function decay(stack) {
  if (stack.hasteCounter > 0) stack.hasteCounter -= 1;
  if (stack.slowCounter > 0) stack.slowCounter -= 1;
  if (stack.blessCounter > 0) stack.blessCounter -= 1;
}

function adjacentEnemy(battle, stack) {
  return living(battle.stacks, stack.side === 'p' ? 'e' : 'p').some(enemy => chebyshev(stack, enemy) <= 1);
}

function endAction(battle) {
  finishIfDecided(battle);
  if (battle.status === 'ACTIVE' && !activeStackId(battle)) nextRound(battle);
}

function stackMoraleValue(battle, stack) {
  if (Number.isFinite(stack.morale)) return clampMorale(stack.morale);
  if (stack.side !== 'p') return 0;
  const base = Number.isFinite(battle.morale) ? battle.morale : 0;
  const mod = Number.isFinite(stack.moraleMod) ? stack.moraleMod : 0;
  return clampMorale(base + mod);
}

function resolveMorale(battle, stack) {
  if (battle.status !== 'ACTIVE' || stack.dead || stack.count <= 0 || stack.moraleChecked || stack.bonusPending) return;
  const morale = stackMoraleValue(battle, stack);
  stack.moraleChecked = true;
  if (!(morale > 0)) return;
  const chance = morale * MORALE_COEFFICIENT;
  const roll = draw(battle);
  const outcome = roll < chance ? 'bonus' : 'none';
  battle.log.push({ type: 'morale', id: stack.id, round: battle.round, morale, chance, roll, outcome, text: outcome === 'bonus' ? 'High morale — extra action' : 'Morale holds' });
  if (outcome !== 'bonus') return;
  stack.moraleBonusGranted = true;
  stack.bonusPending = true;
  stack.acted = false;
  battle.currentBonusId = stack.id;
  battle.bonusRound = battle.round;
  battle.queue = [stack.id, ...battle.queue.filter(item => item !== stack.id)];
}

function finishStackAction(battle, stack, ordinary) {
  const wasBonus = stack.bonusPending === true || battle.currentBonusId === stack.id;
  stack.acted = true;
  stack.bonusPending = false;
  if (battle.currentBonusId === stack.id) {
    battle.currentBonusId = null;
    battle.bonusRound = null;
  }
  decay(stack);
  finishIfDecided(battle);
  if (ordinary && !wasBonus) resolveMorale(battle, stack);
  if (battle.status === 'ACTIVE' && !activeStackId(battle)) nextRound(battle);
}

export function wait(battle, id) {
  const next = clone(battle);
  const stack = requireTurn(next, id);
  if (stack.bonusPending || next.currentBonusId === id) throw new Error('Wait is unavailable during a bonus action');
  if (stack.waited) throw new Error('Wait already used');
  stack.waited = true;
  next.queue = next.queue.filter(item => item !== id).concat(id);
  next.log.push({ type: 'wait', id });
  validateBattle(next);
  return next;
}

export function defend(battle, id) {
  const next = clone(battle);
  const stack = requireTurn(next, id);
  stack.defending = true;
  next.log.push({ type: 'defend', id });
  finishStackAction(next, stack, false);
  validateBattle(next);
  return next;
}

export function skipBonus(battle, id) {
  const next = clone(battle);
  const stack = requireTurn(next, id);
  if (next.currentBonusId !== id || !stack.bonusPending) throw new Error('No bonus action');
  next.log.push({ type: 'skip-bonus', id });
  finishStackAction(next, stack, false);
  validateBattle(next);
  return next;
}

export function move(battle, id, to) {
  if (!Array.isArray(to) || to.length !== 2) throw new Error('Illegal move');
  const next = clone(battle);
  const stack = requireTurn(next, id);
  const legal = legalMoves(next, id).some(cell => cell[0] === to[0] && cell[1] === to[1]);
  if (!legal) throw new Error('Illegal move');
  stack.x = to[0];
  stack.y = to[1];
  next.log.push({ type: 'move', id, to: [to[0], to[1]] });
  finishStackAction(next, stack, true);
  validateBattle(next);
  return next;
}

export function strike(battle, attackerId, defenderId, options = {}) {
  const next = clone(battle);
  const attacker = requireTurn(next, attackerId);
  const defender = stackById(next, defenderId);
  if (attacker.dead || defender.dead || attacker.side === defender.side) throw new Error('Illegal target');
  const g = battleGeometry(next);
  const positioned = next.positioned || attacker.x != null || defender.x != null;
  const ranged = attacker.rng > 0 && !options.forceMelee;
  if (positioned) {
    if (g.commander && attacker.x === g.commander[0] && attacker.y === g.commander[1]) throw new Error('Commander cell is not a stack cell');
    if (ranged) {
      if (attacker.shots <= 0) throw new Error('No ammunition');
      if (chebyshev(attacker, defender) > shootRange(next, attacker)) throw new Error('Out of range');
    } else if (options.approach) {
      const approach = options.approach;
      const legal = legalMoves(next, attackerId).some(cell => cell[0] === approach[0] && cell[1] === approach[1]);
      if (!legal || chebyshev({ x: approach[0], y: approach[1] }, defender) !== 1) throw new Error('Approach is not reachable');
      attacker.x = approach[0];
      attacker.y = approach[1];
    } else if (chebyshev(attacker, defender) !== 1) throw new Error('Not adjacent');
  } else if (ranged && attacker.shots <= 0) throw new Error('No ammunition');
  const adjacent = positioned ? adjacentEnemy(next, attacker) : Boolean(options.adjacentEnemy);
  const hero = options.hero ?? next.hero ?? null;
  const arenaMods = next.arena?.modifiers ?? null;
  const mergedMods = arenaMods
    ? {
        moveMinus: options.mods?.moveMinus ?? arenaMods.moveMinus ?? 0,
        shootPen: options.mods?.shootPen ?? arenaMods.shootPen ?? 0,
        shootBon: options.mods?.shootBon ?? arenaMods.shootBon ?? 0,
        defBon: options.mods?.defBon ?? arenaMods.defBon ?? 0,
        atkBon: options.mods?.atkBon ?? arenaMods.atkBon ?? 0,
      }
    : (options.mods ?? {});
  const elevated = options.elevated === true || attacker.elevated === true || (mergedMods.shootBon > 0);
  const losBlocked = Boolean(
    ranged && positioned && next.arena
    && attacker.x != null && defender.x != null
    && !elevated
    && !hasLineOfSight(next, attacker, defender)
  );
  const longRange = Boolean(
    ranged && positioned && isLongRangeShot(next, attacker, defender)
  );
  attacker.bless = attacker.blessCounter > 0;
  const strikeOpts = { ...options, mods: mergedMods, losBlocked, longRange, ranged, adjacentEnemy: adjacent, hero };
  const preview = previewRetaliation(attacker, defender, strikeOpts);
  const rolled = calcDamage(attacker, defender, { ...strikeOpts, rng: () => draw(next) });
  const applied = applyDamage(defender, rolled.dmg);
  defender.count = applied.count;
  defender.top = applied.top;
  defender.dead = applied.dead;
  attacker.dealt += rolled.dmg;
  if (ranged) attacker.shots -= 1;
  next.log.push({
    type: 'strike',
    attackerId,
    defenderId,
    damage: rolled.dmg,
    killed: applied.killed,
    ranged,
    ...(ranged ? { ...(next.arena ? { losBlocked } : {}), longRange } : {}),
    preview,
  });
  if (!ranged && !applied.dead && !defender.retaliated && defender.count > 0) {
    defender.bless = defender.blessCounter > 0;
    const back = calcDamage(defender, attacker, { hero, mods: mergedMods, rng: () => draw(next), ranged: false });
    const answer = applyDamage(attacker, back.dmg);
    attacker.count = answer.count;
    attacker.top = answer.top;
    attacker.dead = answer.dead;
    defender.dealt += back.dmg;
    defender.retaliated = true;
    next.log.push({ type: 'retaliate', attackerId: defenderId, defenderId: attackerId, damage: back.dmg, killed: answer.killed });
  }
  finishStackAction(next, attacker, true);
  validateBattle(next);
  return next;
}

function healPool(target, amount) {
  const cap = target.maxCount * target.uhp;
  const pool = Math.min(cap, (target.count - 1) * target.uhp + target.top + (amount || 0));
  target.count = Math.max(1, Math.ceil(pool / target.uhp));
  target.top = pool - (target.count - 1) * target.uhp;
  target.dead = false;
}

export function knownBattleSpellIds(battle) {
  const list = Array.isArray(battle?.hero?.spells)
    ? battle.hero.spells
    : (Array.isArray(battle?.hero?.knownSpells) ? battle.hero.knownSpells : null);
  return list ? [...list] : null;
}

export function isBattleSpellKnown(battle, spell) {
  if (!spell) return false;
  if (spell.lv != null && spell.lv > 1 + (battle?.wisdom || 0)) return false;
  const known = knownBattleSpellIds(battle);
  if (known && !known.includes(spell.id)) return false;
  return true;
}

export function castSpell(battle, spell, targetId, power) {
  const next = clone(battle);
  if (next.status !== 'ACTIVE' || next.castThisRound) throw new Error('Spell already cast');
  const actorId = activeStackId(next);
  const actor = actorId ? stackById(next, actorId) : null;
  if (!actor || actor.side !== 'p') throw new Error('The commander acts on the player turn');
  if (!isBattleSpellKnown(next, spell)) throw new Error('Spell is not known');
  if ((next.mana ?? 0) < spell.mana) throw new Error('Not enough mana');
  const target = stackById(next, targetId);
  const amount = spellEffect(spell.id, power);
  if (spell.id === 'arrow' || spell.id === 'bolt' || spell.id === 'fireball') {
    const victims = spell.id === 'fireball'
      ? living(next.stacks, 'e').filter(stack => chebyshev(stack, target) <= 1)
      : [target];
    if (target.side !== 'e' || target.dead || !victims.length) throw new Error('Illegal spell target');
    for (const victim of victims) {
      const applied = applyDamage(victim, amount ?? spell.mana);
      victim.count = applied.count;
      victim.top = applied.top;
      victim.dead = applied.dead;
    }
  } else if (spell.id === 'bless') {
    if (target.side !== 'p' || target.dead) throw new Error('Illegal spell target');
    target.blessCounter = Math.floor(power) + 1;
  } else if (spell.id === 'haste') {
    if (target.side !== 'p' || target.dead) throw new Error('Illegal spell target');
    target.hasteCounter = 3;
  } else if (spell.id === 'slow') {
    if (target.side !== 'e' || target.dead) throw new Error('Illegal spell target');
    target.slowCounter = 3;
  } else if (spell.id === 'cure' || spell.id === 'resurrect') {
    if (target.side !== 'p' || target.dead || target.count <= 0) throw new Error('Dead stacks are not a supported resurrection target');
    healPool(target, amount || 0);
  } else throw new Error('Unsupported spell');
  next.mana -= spell.mana;
  next.castThisRound = true;
  next.log.push({ type: 'spell', id: spell.id, casterId: actorId, targetId });
  finishIfDecided(next);
  validateBattle(next);
  return next;
}

export function retreat(battle) {
  if (!battle || battle.status !== 'ACTIVE') throw new Error('Battle is not active');
  const next = clone(battle);
  next.status = 'RESOLVED';
  next.pendingSettlement = true;
  next.settlementVersion = 2;
  next.outcome = { winner: 'retreat', practice: next.practice, reward: false };
  if (next.arena) next.settlementSummary = calculateFirstAidRecovery(next);
  next.log.push({ type: 'retreat' });
  validateBattle(next);
  return next;
}

function nextRound(battle) {
  battle.round += 1;
  battle.castThisRound = false;
  battle.currentBonusId = null;
  battle.bonusRound = null;
  for (const stack of battle.stacks) {
    stack.acted = false;
    stack.waited = false;
    stack.retaliated = false;
    stack.defending = false;
    stack.moraleChecked = false;
    stack.moraleBonusGranted = false;
    stack.bonusPending = false;
  }
  battle.queue = turnOrder(battle);
}

function finishIfDecided(battle) {
  const players = living(battle.stacks, 'p').length;
  const enemies = living(battle.stacks, 'e').length;
  if (players && enemies) return;
  battle.status = 'RESOLVED';
  battle.pendingSettlement = true;
  battle.settlementVersion = 2;
  const practiceMode = battle.practice === 'skirmish' || battle.practice === 'challenge';
  battle.outcome = { winner: players ? 'p' : enemies ? 'e' : 'none', practice: battle.practice, reward: Boolean(players) && !practiceMode };
  if (battle.arena) battle.settlementSummary = calculateFirstAidRecovery(battle);
}

function chooseDamageSpell(battle, spells) {
  const known = (spells ?? []).filter(spell => isBattleSpellKnown(battle, spell) && spell.mana <= (battle.mana ?? 0) && ['arrow', 'bolt', 'fireball'].includes(spell.id));
  if (!known.length || battle.castThisRound) return null;
  const enemies = living(battle.stacks, 'e');
  if (!enemies.length) return null;
  const fireball = known.find(spell => spell.id === 'fireball');
  if (fireball) {
    const clustered = enemies.find(target => enemies.filter(other => chebyshev(other, target) <= 1).length > 1);
    if (clustered) return { spell: fireball, targetId: clustered.id };
  }
  const single = known.find(spell => spell.id === 'bolt') || known.find(spell => spell.id === 'arrow') || fireball;
  if (!single) return null;
  const target = [...enemies].sort((a, b) => (a.count * a.uhp + a.top) - (b.count * b.uhp + b.top))[0];
  return { spell: single, targetId: target.id };
}

function computeFoeDistanceMap(battle, stack, foes, ignoreUnits = false) {
  const g = battleGeometry(battle);
  const flyer = stack.fly > 0;
  const dist = new Map();
  const queue = [];

  for (const foe of foes) {
    if (foe.x == null || foe.y == null) continue;
    const k = key(foe.x, foe.y);
    if (!dist.has(k)) {
      dist.set(k, 0);
      queue.push([foe.x, foe.y]);
    }
  }

  const passable = (x, y) => {
    if (x < 0 || y < 0 || x >= g.cols || y >= g.rows) return false;
    if (g.commander && x === g.commander[0] && y === g.commander[1]) return false;
    if (g.isHard(x, y) && !flyer) return false;
    if (!ignoreUnits && occupied(battle, x, y, stack.id)) return false;
    return true;
  };

  while (queue.length > 0) {
    const [x, y] = queue.shift();
    const d = dist.get(key(x, y));
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      const nk = key(nx, ny);
      if (dist.has(nk)) continue;
      if (!passable(nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && !flyer && (!passable(x + dx, y) || !passable(x, y + dy))) continue;
      dist.set(nk, d + 1);
      queue.push([nx, ny]);
    }
  }

  return dist;
}

export function autoStep(battle, options = {}) {
  if (battle.status !== 'ACTIVE') return clone(battle);
  const id = activeStackId(battle);
  if (!id) return clone(battle);
  const stack = stackById(battle, id);
  if (stack.side === 'p') {
    const spell = chooseDamageSpell(battle, options.spells);
    if (spell) return castSpell(battle, spell.spell, spell.targetId, options.hero?.pow ?? battle.hero?.pow ?? 0);
  }
  const foes = living(battle.stacks, stack.side === 'p' ? 'e' : 'p');
  if (!foes.length) return clone(battle);
  const hero = options.hero ?? battle.hero ?? null;
  const positioned = battle.positioned || stack.x != null;
  if (!positioned) {
    const ranged = stack.rng > 0 && stack.shots > 0;
    return strike(battle, id, foes[0].id, { ...options, hero, ranged, forceMelee: !ranged });
  }
  if (stack.rng > 0 && stack.shots > 0) {
    const shot = foes
      .filter(enemy => canShoot(battle, stack, enemy))
      .sort((a, b) => Number(isLongRangeShot(battle, stack, a)) - Number(isLongRangeShot(battle, stack, b)) || chebyshev(stack, a) - chebyshev(stack, b))[0];
    if (shot) return strike(battle, id, shot.id, { hero });
  }
  const orderedFoes = battle.arena
    ? [...foes].sort((a, b) => chebyshev(stack, a) - chebyshev(stack, b))
    : foes;
  for (const enemy of orderedFoes) {
    if (chebyshev(stack, enemy) === 1) return strike(battle, id, enemy.id, { hero, forceMelee: true });
    const approaches = meleeApproaches(battle, id, enemy.id).filter(Boolean);
    if (approaches.length) return strike(battle, id, enemy.id, { hero, forceMelee: true, approach: approaches[0] });
  }

  const moves = legalMoves(battle, id);
  if (stack.rng > 0 && stack.shots > 0 && moves.length > 0) {
    const range = shootRange(battle, stack);
    const fullDist = battle.arena ? LONG_RANGE_FULL_DISTANCE : COMPACT_LONG_RANGE_FULL_DISTANCE;
    const shootingMoves = moves.filter(cell => foes.some(enemy => chebyshev({ x: cell[0], y: cell[1] }, enemy) <= range));
    if (shootingMoves.length > 0) {
      let best = null;
      for (const cell of shootingMoves) {
        const pos = { x: cell[0], y: cell[1] };
        const minDist = Math.min(...foes.map(enemy => chebyshev(pos, enemy)));
        const hasFull = foes.some(enemy => chebyshev(pos, enemy) <= fullDist) ? 1 : 0;
        if (!best
          || (minDist > 1) !== (best.minDist > 1) && minDist > 1
          || ((minDist > 1) === (best.minDist > 1) && (minDist > best.minDist || (minDist === best.minDist && hasFull > best.hasFull)))) {
          best = { cell, minDist, hasFull };
        }
      }
      if (best) return move(battle, id, best.cell);
    }
  }
  if (!battle.arena) {
    const here = Math.min(...foes.map(enemy => chebyshev(stack, enemy)));
    let best = null;
    for (const cell of moves) {
      const dist = Math.min(...foes.map(enemy => chebyshev({ x: cell[0], y: cell[1] }, enemy)));
      if (dist < here && (!best || dist < best.dist)) best = { cell, dist };
    }
    if (best) return move(battle, id, best.cell);
    return defend(battle, id);
  }

  // On 18x12 dynamic battlefields, route around rivers, bridges, curtain walls, and obstacles via BFS
  if (moves.length > 0) {
    const openDist = computeFoeDistanceMap(battle, stack, foes, false);
    const terrainDist = computeFoeDistanceMap(battle, stack, foes, true);
    const hereKey = key(stack.x, stack.y);
    const hereOpen = openDist.get(hereKey) ?? Infinity;
    const hereTerrain = terrainDist.get(hereKey) ?? Infinity;
    const hereCheb = Math.min(...foes.map(enemy => chebyshev(stack, enemy)));

    let bestOpen = null;
    for (const cell of moves) {
      const ck = key(cell[0], cell[1]);
      const dOpen = openDist.get(ck) ?? Infinity;
      const dTerr = terrainDist.get(ck) ?? Infinity;
      const dCheb = Math.min(...foes.map(enemy => chebyshev({ x: cell[0], y: cell[1] }, enemy)));
      if (dOpen < hereOpen) {
        if (!bestOpen || dOpen < bestOpen.dOpen || (dOpen === bestOpen.dOpen && (dTerr < bestOpen.dTerr || (dTerr === bestOpen.dTerr && dCheb < bestOpen.dCheb)))) {
          bestOpen = { cell, dOpen, dTerr, dCheb };
        }
      }
    }
    if (bestOpen) return move(battle, id, bestOpen.cell);

    let bestTerr = null;
    for (const cell of moves) {
      const ck = key(cell[0], cell[1]);
      const dTerr = terrainDist.get(ck) ?? Infinity;
      const dCheb = Math.min(...foes.map(enemy => chebyshev({ x: cell[0], y: cell[1] }, enemy)));
      if (dTerr < hereTerrain || (dTerr === hereTerrain && dCheb < hereCheb)) {
        if (!bestTerr || dTerr < bestTerr.dTerr || (dTerr === bestTerr.dTerr && dCheb < bestTerr.dCheb)) {
          bestTerr = { cell, dTerr, dCheb };
        }
      }
    }
    if (bestTerr) return move(battle, id, bestTerr.cell);
  }

  return defend(battle, id);
}

export function playOut(battle, options = {}) {
  let next = clone(battle);
  const maxSteps = options.maxSteps ?? (battle?.arena ? 1200 : 400);
  let guard = 0;
  while (next.status === 'ACTIVE' && guard < maxSteps) {
    next = autoStep(next, options);
    guard += 1;
  }
  return next;
}

export function autoBattle(spec, options = {}) {
  return playOut(startBattle(spec), options);
}

export function deploy(battle, stack) {
  if (!stack || stack.dead || stack.count <= 0) throw new Error('Dead stack cannot deploy');
  if (battle.stacks.some(item => item.id === stack.id)) throw new Error('Stack is already deployed');
  const next = clone(battle);
  const g = battleGeometry(next);
  next.stacks.push({ ...normalize(stack), acted: true });
  if (next.stacks.filter(item => !item.dead).length > g.maxStacks) throw new Error('Too many stacks');
  validateBattle(next);
  return next;
}

function fieldStacks(state, data, sources, cells, side, hpBon = 0) {
  const fielded = [];
  const unfielded = [];
  const reserves = [];
  sources.forEach((source, index) => {
    const stats = unitStats(source, data);
    const uhp = side === 'p' && hpBon > 0 ? Math.round(stats.hp * (1 + hpBon)) : stats.hp;
    const baseStack = {
      id: source.id ?? `${side}${index}`,
      campaignId: side === 'p' ? (Object.hasOwn(source, 'campaignId') ? source.campaignId : source.id) : null,
      ...(source.sourceId ? { sourceId: source.sourceId } : {}),
      side,
      count: source.count,
      maxCount: source.count,
      initialCount: source.count,
      atk: stats.atk,
      def: stats.def,
      dmin: stats.dmin,
      dmax: stats.dmax,
      uhp,
      top: uhp,
      spd: stats.spd,
      rng: stats.rng,
      shots: stats.shots,
      fly: stats.fly,
      kind: source.kind,
      type: source.type,
      age: source.age,
      rank: source.rank ?? 0,
      xp: source.xp ?? 0,
    };
    if (fielded.length >= cells.length) {
      unfielded.push(side === 'p' ? (source.sourceId ?? source.id ?? `${side}-extra-${index}`) : (source.id ?? `${side}-extra-${index}`));
      if (side === 'p') reserves.push(baseStack);
      return;
    }
    const cell = cells[fielded.length];
    fielded.push({
      ...baseStack,
      x: cell[0],
      y: cell[1],
    });
  });
  return { fielded, unfielded, reserves };
}

function battleHeroSnapshot(state, data) {
  const stats = heroStats(state, data);
  const morale = battleMorale(state, data);
  const hero = {
    atk: stats.atk,
    def: stats.def,
    pow: stats.pow,
    kno: stats.kno,
    luck: stats.luck,
    morale,
    skills: { ...state.hero.skills },
    shootBon: stats.shootBon || 0,
    spdBon: stats.spdBon || 0,
    hpBon: stats.hpBon || 0,
  };
  if (state.originalSpellLearning === true || Array.isArray(state.hero?.spells)) {
    hero.spells = Array.isArray(state.hero?.spells)
      ? [...state.hero.spells]
      : [...new Set(['arrow', data.CLASSES?.[state.hero?.class]?.spell].filter(Boolean))];
  }
  return { hero, stats, morale };
}

export function createEncounterBattle(state, data, options = {}) {
  const pending = state.adventure?.pendingEncounter;
  if (!pending || !String(pending.status).startsWith('UNRESOLVED')) throw new Error('No unresolved encounter');
  const deploy = options.deploy === true;
  const { hero, stats, morale } = battleHeroSnapshot(state, data);

  const livingArmy = (state.army ?? []).filter(stack => stack.count > 0);
  if (options.legacyArena === true) {
    const allies = fieldStacks(state, data, livingArmy, ALLIED_CELLS, 'p', stats.hpBon || 0);
    const enemies = fieldStacks(state, data, (pending.pack?.stacks ?? []).map((stack, index) => ({ ...stack, id: `e${index}`, kind: stack.kind ?? 'creature', age: stack.age ?? state.age, rank: stack.rank ?? 0 })), ENEMY_CELLS, 'e');
    if (!allies.fielded.length || !enemies.fielded.length) throw new Error('Incomplete encounter');
    if (deploy) {
      for (const stack of allies.fielded) { delete stack.x; delete stack.y; }
    }
    return startBattle({
      id: `battle-${pending.id}`,
      positioned: true,
      practice: 'campaign',
      rngState: state.rngState,
      mana: state.hero.mana,
      wisdom: state.hero.skills.wisdom,
      hero,
      morale,
      stacks: [...allies.fielded, ...enemies.fielded],
      ...(deploy ? { deployment: { movableIds: allies.fielded.map(item => item.id) } } : {}),
      encounterId: pending.id,
      origin: pending.origin ?? [state.adventure.x, state.adventure.y],
      adventureCell: [state.adventure.x, state.adventure.y],
      difficulty: pending.difficulty ?? pending.pack?.difficulty ?? 1,
      unfielded: [...allies.unfielded, ...enemies.unfielded],
      reserves: allies.reserves,
    });
  }

  if (!livingArmy.length || !(pending.pack?.stacks?.length)) throw new Error('Incomplete encounter');
  const context = options.context ?? exportTacticalContext(
    state,
    state.adventureWorldId,
    pending.cell ?? [state.adventure.x, state.adventure.y],
    pending.pack
  );
  const arena = options.arena ?? generateBattlefieldArena(context);
  const allies = fieldStacks(state, data, livingArmy, arena.alliedAnchors, 'p', stats.hpBon || 0);
  if (deploy) {
    for (const stack of allies.fielded) { delete stack.x; delete stack.y; }
  }
  const enemySources = (pending.pack?.stacks ?? []).map((stack, index) => ({
    ...stack,
    id: `e${index}`,
    kind: stack.kind ?? 'creature',
    age: stack.age ?? state.age,
    rank: stack.rank ?? 0,
  }));
  const enemies = fieldStacks(state, data, enemySources.slice(0, 8), arena.enemyAnchors, 'e');
  if (!allies.fielded.length || !enemies.fielded.length) throw new Error('Incomplete encounter');

  const overflowEnemies = enemySources.slice(8).map((stack, idx) => stack.id ?? `e-extra-${idx}`);

  return startBattle({
    id: `battle-${pending.id}`,
    positioned: true,
    practice: 'campaign',
    rngState: state.rngState,
    mana: state.hero.mana,
    wisdom: state.hero.skills.wisdom,
    hero,
    morale,
    arena,
    stacks: [...allies.fielded, ...enemies.fielded],
    ...(deploy ? { deployment: { movableIds: allies.fielded.map(item => item.id) } } : {}),
    encounterId: pending.id,
    origin: pending.origin ?? [state.adventure.x, state.adventure.y],
    adventureCell: [state.adventure.x, state.adventure.y],
    difficulty: pending.difficulty ?? pending.pack?.difficulty ?? 1,
    unfielded: [...allies.unfielded, ...enemies.unfielded, ...overflowEnemies],
    reserves: allies.reserves,
  });
}

export function previewDuelPack(state, data, options = {}) {
  const box = { rngState: (options.seed ?? state.rngState ?? 1) >>> 0 };
  const row = options.row ?? (1 + drawInt(box, 5));
  const generated = makePack(box, data, state.age, { boss: false, row });
  const stacks = generated.stacks.map((stack, index) => ({
    ...stack,
    id: `duel-e${index}`,
    xp: 0,
  }));
  return {
    stacks,
    boss: false,
    row: generated.row,
    power: generated.power,
    reward: duelReward(generated.power),
  };
}

export function createDuelBattle(state, data, options = {}) {
  const deploy = options.deploy === true;
  const { hero, stats, morale } = battleHeroSnapshot(state, data);
  const livingArmy = (state.army ?? []).filter(stack => stack.count > 0);
  const allies = fieldStacks(state, data, livingArmy, ALLIED_CELLS, 'p', stats.hpBon || 0);
  if (deploy) {
    if (!allies.fielded.length) throw new Error('No living army stacks');
    for (const stack of allies.fielded) { delete stack.x; delete stack.y; }
  }
  let pack;
  let power = null;
  let reward = null;
  let baseReward = null;
  let spoilsApplied = false;
  let duelRow = null;
  if (options.pack && Array.isArray(options.pack.stacks)) {
    pack = options.pack.stacks.map((stack, index) => ({
      ...stack,
      id: stack.id ?? `duel-e${index}`,
      kind: stack.kind ?? 'creature',
      age: stack.age ?? state.age,
      rank: stack.rank ?? 0,
      xp: stack.xp ?? 0,
    }));
    power = options.pack.power ?? options.power ?? null;
    duelRow = options.pack.row ?? options.row ?? null;
    reward = options.pack.reward ? structuredClone(options.pack.reward) : (power != null ? duelReward(power) : null);
    baseReward = options.pack.baseReward ? structuredClone(options.pack.baseReward) : null;
    spoilsApplied = options.pack.spoilsApplied === true;
  } else if (options.seededPack === true) {
    const generated = previewDuelPack(state, data, options);
    pack = generated.stacks;
    power = generated.power;
    duelRow = generated.row;
    reward = generated.reward;
  } else {
    pack = [
      { id: 'duel-e', kind: 'creature', type: 'wolf', age: state.age, count: 4, rank: 0, xp: 0 },
    ];
    if (state.age >= 1) {
      pack.push({ id: 'duel-e2', kind: 'creature', type: 'wolf', age: state.age, count: 4, rank: 0, xp: 0 });
    }
  }
  const enemies = fieldStacks(state, data, pack, ENEMY_CELLS, 'e');
  const battle = startBattle({
    id: `duel-${state.day}-${state.revision}`,
    positioned: true,
    practice: 'campaign',
    rngState: state.rngState,
    mana: state.hero.mana,
    wisdom: state.hero.skills.wisdom,
    hero,
    morale,
    stacks: [...allies.fielded, ...enemies.fielded],
    ...(deploy ? { deployment: { movableIds: allies.fielded.map(item => item.id) } } : {}),
    encounterId: `duel-${state.day}`,
    difficulty: power ?? 1,
    unfielded: [...allies.unfielded, ...enemies.unfielded],
    reserves: allies.reserves,
  });
  if (power != null) battle.power = power;
  if (reward) battle.reward = reward;
  if (baseReward) battle.baseReward = baseReward;
  if (spoilsApplied) battle.spoilsApplied = true;
  if (duelRow != null) battle.duelRow = duelRow;
  return battle;
}

export function createChallengeBattle(seed, code) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || typeof code !== 'string' || code !== code.trim() || !/^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/.test(code)) throw new Error('Invalid challenge');
  const stack = (id, side, x, y, count, identity) => ({
    id, side, x, y, count, maxCount: count, atk: 4, def: 3, dmin: 2, dmax: 3, uhp: 10, top: 10, spd: 5, rng: 0, shots: 0, fly: 0,
    kind: identity.kind, type: identity.type, age: 0,
  });
  const battle = startBattle({
    id: `challenge-${code}`,
    positioned: true,
    practice: 'challenge',
    rngState: seed >>> 0,
    mana: 0,
    wisdom: 0,
    stacks: [
      stack('ch-p', 'p', 1, 8, 6, { kind: 'role', type: 'melee' }),
      stack('ch-e', 'e', 5, 1, 4, { kind: 'creature', type: 'wolf' }),
    ],
    difficulty: 1,
  });
  battle.challenge = { schema: 1, scenarioId: 'duel-v1', seed: seed >>> 0, label: code };
  return battle;
}

export function createSkirmishBattle(state, data, previousTutorialStepOrOptions = null) {
  const opts = typeof previousTutorialStepOrOptions === 'object' && previousTutorialStepOrOptions !== null
    ? previousTutorialStepOrOptions
    : { previousTutorialStep: previousTutorialStepOrOptions };
  const previousTutorialStep = opts.previousTutorialStep ?? null;
  const deploy = opts.deploy !== false;
  const { hero, stats, morale } = battleHeroSnapshot(state, data);
  const owned = (state.army ?? []).filter(source => source.count > 0);
  const allies = fieldStacks(state, data, owned.length ? owned.map(source => ({ ...source, id: `sk-p-${source.id}`, sourceId: source.id, campaignId: null })) : [{
    id: 'sk-p-training', campaignId: null, kind: 'role', type: 'melee', age: state.age, count: 6, rank: 0, xp: 0,
  }], ALLIED_CELLS, 'p', stats.hpBon || 0);
  if (deploy) {
    for (const stack of allies.fielded) { delete stack.x; delete stack.y; }
  }
  const enemies = fieldStacks(state, data, [
    { id: 'sk-e-wolf', kind: 'creature', type: 'wolf', age: state.age, count: 4, rank: 0, xp: 0 },
    { id: 'sk-e-bandit', kind: 'creature', type: 'bandit', age: state.age, count: 3, rank: 0, xp: 0 },
    { id: 'sk-e-bear', kind: 'creature', type: 'bear', age: state.age, count: 2, rank: 0, xp: 0 },
  ], ENEMY_CELLS, 'e');
  return startBattle({
    id: `skirmish-${state.day}-${state.revision}`,
    positioned: true,
    practice: 'skirmish',
    rngState: state.rngState,
    mana: state.hero.mana,
    wisdom: state.hero.skills.wisdom,
    hero,
    morale,
    stacks: [...allies.fielded, ...enemies.fielded],
    ...(deploy ? { deployment: { movableIds: allies.fielded.map(item => item.id), previousTutorialStep } } : {}),
    difficulty: 0,
    unfielded: [...allies.unfielded, ...enemies.unfielded],
    reserves: allies.reserves,
  });
}
