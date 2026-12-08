import test from 'node:test';
import assert from 'node:assert/strict';
import contract from '../src/data/implementation-contract.json' with { type: 'json' };
import data from '../src/data/reference-data.json' with { type: 'json' };
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };
import { adventureLeadCreature, command, getRegionDefinition, newCampaign } from '../src/core/campaign.js';
import { checksum, decode, encode } from '../src/core/save.js';
import { adventureGeometryForWorld, adventureMap, isOpen, routeTo, stepCost } from '../src/core/navigation.js';
import { dwellingPool } from '../src/core/mechanics.js';
import { beginActorFrame, drawActor, drawMount } from '../src/client/actor.js';
import {
  DISPLAY_HEIGHT,
  MOUNT_BODY_HEIGHT,
  adventureAnchorLabel,
  adventureTravelMotion,
  displayedCssHeight,
  heightInBand,
  heroCssHeight,
  paintAdventureSites,
  contactShadowAttrs,
  heroFigureScale,
  heroLocalHeight,
  hitRectangle,
  paintedFigureExtent,
  permanentHeroLabel,
  usefulMapFraction,
} from '../src/client/adventure-presentation.js';

const SEED = 123456789;

function enter(worldId, seed = SEED) {
  const fresh = newCampaign(contract, data, 1000, seed, worldId);
  return command(fresh, { id: `enter-${worldId}-${seed}`, type: 'ENTER_ADVENTURE', payload: {} }, 1000, data);
}

function geometryOf(state) {
  return adventureGeometryForWorld(contract.geometry.adventure, worlds.find(world => world.id === state.adventureWorldId), state.seed);
}

test('stored packs are deterministic, shown before a fight, and kept across reload', () => {
  const first = enter('grasslands');
  const geometry = geometryOf(first);
  const guardCell = geometry.anchors['guard-ruin'].map(Math.floor);
  const key = guardCell.join(',');
  const pack = first.adventure.encounterPacks[key];
  assert.ok(pack?.stacks?.length);
  const again = enter('grasslands');
  assert.deepEqual(again.adventure.encounterPacks[key], pack);
  const lead = adventureLeadCreature(first, geometry, 'guard-ruin');
  assert.equal(lead, pack.stacks.find(stack => stack.kind === 'creature').type);

  const custom = structuredClone(first);
  custom.adventure.encounterPacks[key] = structuredClone(pack);
  custom.adventure.encounterPacks[key].stacks[0].type = lead === 'wolf' ? 'bandit' : 'wolf';
  custom.adventure.encounterPacks[key].stacks[0].kind = 'creature';
  const kept = decode(encode(custom, data), data);
  assert.equal(kept.adventure.encounterPacks[key].stacks[0].type, custom.adventure.encounterPacks[key].stacks[0].type);

  const bare = structuredClone(first);
  delete bare.adventure.encounterPacks;
  const text = JSON.stringify(bare);
  const envelope = JSON.stringify({ schema: 1, payload: text, checksum: checksum(text) });
  const filled = decode(envelope, data);
  const refilled = decode(encode(filled, data), data);
  assert.deepEqual(refilled.adventure.encounterPacks[key], filled.adventure.encounterPacks[key]);
  assert.ok(filled.adventure.encounterPacks[key].stacks.length);
});

test('the map enemy is the lead of the pack the battle uses', () => {
  let state = enter('grasslands');
  const geometry = geometryOf(state);
  const guard = geometry.anchors['guard-ruin'].map(Math.floor);
  const cleared = adventureMap(geometry);
  cleared.guards.delete(guard.join(','));
  const route = routeTo(cleared, geometry.anchors.hero.map(Math.floor), guard);
  state.adventure.x = route.cells.at(-2)?.[0] ?? state.adventure.x;
  state.adventure.y = route.cells.at(-2)?.[1] ?? state.adventure.y;
  const step = [guard];
  state = command(state, { id: 'onto-guard', type: 'MOVE', payload: { path: step } }, 1000, data);
  const lead = state.adventure.encounterPacks[guard.join(',')].stacks.find(stack => stack.kind === 'creature').type;
  assert.equal(state.adventure.pendingEncounter.pack.stacks[0].type, lead);
  state = command(state, { id: 'fight-guard', type: 'BEGIN_ENCOUNTER', payload: {} }, 1000, data);
  const enemy = state.battle.stacks.find(stack => stack.side === 'e');
  assert.equal(enemy.type, lead);
  assert.equal(adventureLeadCreature(state, geometry, 'guard-ruin'), lead);
});

test('required guards close every exit until they are resolved', () => {
  for (const world of worlds) {
    const region = getRegionDefinition(world.id);
    const guardId = region.requiredObjectives.find(item => item.type === 'guard').targetId;
    let state = enter(world.id);
    const geometry = geometryOf(state);
    const hero = [state.adventure.x, state.adventure.y];
    const guard = geometry.anchors[guardId].map(Math.floor);
    const blocked = adventureMap(geometry);
    assert.throws(() => routeTo(blocked, hero, region.exit.cell), /No legal route/, world.id);
    const cleared = adventureMap(geometry);
    cleared.guards.delete(guard.join(','));
    const route = routeTo(cleared, hero, region.exit.cell);
    const guardAt = route.cells.findIndex(cell => cell[0] === guard[0] && cell[1] === guard[1]);
    assert.ok(guardAt >= 0, world.id);
    const past = route.cells.slice(guardAt, guardAt + 2);
    if (past.length > 1) {
      state.adventure.x = guardAt === 0 ? hero[0] : route.cells[guardAt - 1][0];
      state.adventure.y = guardAt === 0 ? hero[1] : route.cells[guardAt - 1][1];
      assert.throws(() => command(state, { id: `past-${world.id}`, type: 'MOVE', payload: { path: past } }, 1000, data), /Unresolved guard/);
    }
    state.adventure.resolvedGuards.push(guard.join(','));
    const opened = command(state, { id: `open-${world.id}`, type: 'MOVE', payload: { path: past } }, 1000, data);
    assert.equal(opened.adventure.x, past.at(-1)[0]);
    assert.equal(opened.adventure.y, past.at(-1)[1]);
  }
});

test('region travel keeps the kingdom and a collected cache survives reload', () => {
  let state = enter('grasslands');
  const geometry = geometryOf(state);
  const map = adventureMap(geometry);
  for (const guard of [...map.guards]) {
    state.adventure.resolvedGuards.push(guard);
    map.guards.delete(guard);
  }
  const wood = geometry.anchors.wood.map(Math.floor);
  state = walk(state, map, wood, 'wood');
  const beforeResources = { ...state.resources };
  const amount = state.adventure.cacheOffers.wood;
  state = command(state, { id: 'claim-wood', type: 'CLAIM_ADVENTURE_CACHE', payload: { id: 'wood' } }, 1000, data);
  assert.equal(state.resources.wood, beforeResources.wood + amount);
  assert.equal(state.resources.food, beforeResources.food);
  assert.throws(() => command(state, { id: 'claim-wood-2', type: 'CLAIM_ADVENTURE_CACHE', payload: { id: 'wood' } }, 1000, data), /Cache already collected/);
  const region = getRegionDefinition('grasslands');
  const guardId = region.requiredObjectives.find(item => item.type === 'guard').targetId;
  const guard = geometry.anchors[guardId].map(Math.floor);
  if (!state.adventure.resolvedGuards.includes(guard.join(','))) state.adventure.resolvedGuards.push(guard.join(','));
  state.adventure.pendingEncounter = null;
  state.adventure.x = region.exit.cell[0];
  state.adventure.y = region.exit.cell[1];
  const heroId = state.hero.id;
  const armyIds = state.army.map(stack => stack.id);
  const plots = state.plots.map(plot => plot.id);
  const moves = state.adventure.moves;
  const resources = { ...state.resources };
  state = command(state, { id: 'to-tundra', type: 'TRAVEL_REGION', payload: { targetRegionId: 'tundra' } }, 1000, data);
  assert.equal(state.adventureWorldId, 'tundra');
  assert.equal(state.hero.id, heroId);
  assert.deepEqual(state.army.map(stack => stack.id), armyIds);
  assert.deepEqual(state.plots.map(plot => plot.id), plots);
  assert.deepEqual(state.resources, resources);
  assert.ok(state.adventure.moves <= moves);
  const reloaded = decode(encode(state, data), data);
  assert.equal(reloaded.adventureWorldId, 'tundra');
  assert.ok(reloaded.adventureRegions.grasslands.resolvedGuards.includes(guard.join(',')));
  assert.ok(reloaded.adventureRegions.grasslands.collectedCaches.includes('wood'));
  assert.equal(reloaded.adventure.collectedCaches.includes('wood'), false);
});

test('shrines, mills, mines, dwellings and hostile towns follow the live commands', () => {
  const shrines = [
    ['grasslands', 'skill', 'OFFER_ADVENTURE_SHRINE_SKILL'],
    ['tundra', 'spell', 'CLAIM_ADVENTURE_SHRINE_WISDOM'],
    ['haunted-marsh', 'kno', 'CLAIM_ADVENTURE_SHRINE_KNO'],
    ['desert-volcano', 'xp', 'CLAIM_ADVENTURE_SHRINE_XP'],
  ];
  for (const [worldId, , commandName] of shrines) {
    let state = enter(worldId, 4242);
    const site = geometryOf(state).sites.find(row => row.id === 'shrine');
    state.adventure.x = site.approach[0];
    state.adventure.y = site.approach[1];
    const resources = { ...state.resources };
    state = command(state, { id: `shrine-${worldId}`, type: commandName, payload: {} }, 1000, data);
    if (commandName === 'OFFER_ADVENTURE_SHRINE_SKILL') {
      state = command(state, { id: `choose-${worldId}`, type: 'CHOOSE_SKILL', payload: { skill: state.hero.offers.at(-1).choices[0] } }, 1000, data);
    }
    assert.throws(() => command(state, { id: `shrine-${worldId}-2`, type: commandName, payload: {} }, 1000, data), /already visited|pending skill offer|Wisdom is already/);
    assert.equal(state.resources.food, resources.food);
  }
  let mill = enter('jade-karst', 5151);
  const millSite = geometryOf(mill).sites.find(row => row.id === 'mill');
  mill.adventure.x = millSite.approach[0];
  mill.adventure.y = millSite.approach[1];
  const wallet = { ...mill.resources };
  assert.throws(() => command(mill, { id: 'mill', type: 'CLAIM_ADVENTURE_SITE', payload: { id: 'mill' } }, 1000, data), /Kingdom production supplies this resource/);
  assert.deepEqual(mill.resources, wallet);
  const mineSite = geometryOf(mill).sites.find(row => row.id === 'mine');
  mill.adventure.x = mineSite.approach[0];
  mill.adventure.y = mineSite.approach[1];
  assert.throws(() => command(mill, { id: 'mine', type: 'CLAIM_ADVENTURE_SITE', payload: { id: 'mine' } }, 1000, data), /Kingdom production supplies this resource/);
  assert.deepEqual(mill.resources, wallet);

  let dwelling = enter('grasslands', 6161);
  const home = geometryOf(dwelling).sites.find(row => row.id === 'dwelling');
  dwelling.adventure.x = home.approach[0];
  dwelling.adventure.y = home.approach[1];
  const offer = dwellingPool(data, dwelling.age)[0];
  dwelling = command(dwelling, { id: 'offer-den', type: 'OFFER_DWELLING', payload: { type: offer } }, 1000, data);
  assert.equal(dwelling.dwelling.type, offer);
  dwelling.army.pop();
  dwelling = command(dwelling, { id: 'claim-den', type: 'CLAIM_DWELLING', payload: {} }, 1000, data);
  assert.equal(dwelling.dwelling.claimed, true);
  assert.equal(dwelling.army.at(-1).type, offer);

  let siege = enter('underworld', 7171);
  const town = geometryOf(siege).sites.find(row => row.id === 'town');
  siege.adventure.x = town.approach[0];
  siege.adventure.y = town.approach[1];
  assert.throws(() => command(enter('grasslands', 7171), { id: 'friendly-siege', type: 'START_ADVENTURE_DEFENSE', payload: { siteId: 'town' } }, 1000, data), /Unknown hostile|approach/);
  siege = command(siege, { id: 'siege-1', type: 'START_ADVENTURE_DEFENSE', payload: { siteId: 'town' } }, 1000, data);
  assert.throws(() => command(siege, { id: 'siege-2', type: 'START_ADVENTURE_DEFENSE', payload: { siteId: 'town' } }, 1000, data), /Battle already open|Defense result is pending/);
  for (const enemy of siege.defense.queue) Object.assign(enemy, { spawned: true, hp: 0, progress: 10, leaked: false });
  Object.assign(siege.defense, { enemies: [...siege.defense.queue], clearedWaves: siege.defense.waves, status: 'RESOLVED', pendingSettlement: true, winner: 'p' });
  siege = command(siege, { id: 'siege-win', type: 'SETTLE_DEFENSE', payload: {} }, 1000, data);
  assert.ok(siege.adventure.capturedSettlements.includes('town'));
  assert.throws(() => command(siege, { id: 'siege-3', type: 'START_ADVENTURE_DEFENSE', payload: { siteId: 'town' } }, 1000, data), /already captured/);
});

test('every world blocks masked terrain and keeps bridge routes on open decks', () => {
  for (const world of worlds) {
    const state = enter(world.id);
    const geometry = geometryOf(state);
    const map = adventureMap(geometry);
    const hero = [state.adventure.x, state.adventure.y];
    assert.ok(map.roads.has(hero.join(',')), `${world.id} hero stands on a road`);
    let blockedCell = null;
    for (const cells of Object.values(geometry.terrainMasks ?? {})) {
      for (const [x, y] of cells ?? []) {
        if (!isOpen(map, x, y)) { blockedCell = [x, y]; break; }
      }
      if (blockedCell) break;
    }
    assert.ok(blockedCell, `${world.id} has a blocked mask cell`);
    assert.throws(() => routeTo(map, hero, blockedCell), /Blocked terrain|No legal route/);
    const sample = [...map.roads].map(id => id.split(',').map(Number)).find(cell => !(cell[0] === hero[0] && cell[1] === hero[1]) && isOpen(map, cell[0], cell[1]));
    if (sample) {
      try {
        const route = routeTo(map, hero, sample);
        assert.ok(route.cells.every(cell => isOpen(map, cell[0], cell[1]) || map.bridge.has(cell.join(','))));
      } catch (error) {
        assert.match(error.message, /No legal route|Blocked terrain/);
      }
    }
    const deck = [...map.bridge][0];
    if (deck) {
      const goal = deck.split(',').map(Number);
      try {
        const route = routeTo(map, hero, goal);
        assert.ok(route.cells.some(cell => map.bridge.has(cell.join(','))));
        assert.ok(route.cells.every(cell => isOpen(map, cell[0], cell[1])));
      } catch (error) {
        assert.match(error.message, /No legal route/);
      }
    }
  }
});

test('presentation sizes, labels, shadows and reduced motion match the ladder', () => {
  const hero = heroCssHeight(1280, 720);
  const cache = displayedCssHeight(DISPLAY_HEIGHT.resource, 1280, 720);
  const enemy = displayedCssHeight(DISPLAY_HEIGHT.enemy, 1280, 720);
  const shrine = displayedCssHeight(DISPLAY_HEIGHT.shrine, 1280, 720);
  const exit = displayedCssHeight(DISPLAY_HEIGHT.exit, 1280, 720);
  const town = displayedCssHeight(DISPLAY_HEIGHT.town, 1280, 720);
  assert.ok(hero >= 60 && hero <= 72);
  assert.ok(hero > cache && hero > enemy);
  assert.ok(heightInBand(cache, 'resource'));
  assert.ok(heightInBand(enemy, 'enemy'));
  assert.ok(heightInBand(shrine, 'shrine'));
  assert.ok(heightInBand(exit, 'exit'));
  assert.ok(heightInBand(town, 'town'));
  for (const height of [cache, enemy, shrine, exit]) {
    assert.ok(displayedCssHeight(height, 825, 375) >= height * 0.6);
  }
  const coverScale = Math.max(1280 / 1672, 720 / 940);
  const mountedScale = heroFigureScale(heroLocalHeight('mounted', 'knight'), coverScale);
  const footScale = heroFigureScale(heroLocalHeight('on-foot', 'knight'), coverScale);
  const host = svgNode('svg');
  beginActorFrame();
  const mounted = drawMount(host, svgNode, { x: 0, y: 0, scale: mountedScale, riderClass: 'knight', reduced: true, rigShadow: false });
  const mountedCss = paintedFigureExtent(mounted).height * coverScale;
  assert.ok(findDrawn(mounted, node => node.getAttribute?.('data-actor') === 'knight'), 'the mounted figure keeps its rider');
  assert.ok(paintedFigureExtent(mounted).height > MOUNT_BODY_HEIGHT * mountedScale, 'the rider extends past the horse body');
  assert.ok(mountedCss >= 60 && mountedCss <= 72, `mounted hero is ${mountedCss}`);
  beginActorFrame();
  const onFoot = drawActor(host, svgNode, 'knight', { x: 0, y: 0, scale: footScale, reduced: true, rigShadow: false });
  const onFootCss = paintedFigureExtent(onFoot).height * coverScale;
  assert.ok(onFootCss >= 60 && onFootCss <= 72, `on-foot hero is ${onFootCss}`);
  const site = svgNode('g');
  paintAdventureSites(site, svgNode, {
    feet: [40, 80],
    siteId: 'mill',
    shadow: contactShadowAttrs(40),
    sprite: { href: 'mill.png', x: 20, y: 10, width: 40, height: 70 },
  });
  const filled = site.childNodes.filter(node => node.name === 'ellipse' && node.getAttribute('fill') && node.getAttribute('fill') !== 'none' && !node.getAttribute('data-contact-shadow'));
  assert.equal(filled.length, 0);
  assert.equal(site.childNodes.filter(node => node.getAttribute('data-contact-shadow') === 'mill').length, 1);
  assert.equal(site.childNodes.some(node => node.getAttribute('data-site-approach-ring')), false);
  assert.equal(adventureAnchorLabel({ kind: 'cache', resourceId: 'gold', amount: 5, hovered: false }), null);
  assert.equal(adventureAnchorLabel({ kind: 'cache', resourceId: 'gold', amount: 5, hovered: true }), '+5 gold');
  assert.equal(permanentHeroLabel(), null);
  assert.equal(adventureTravelMotion(true, [0, 0], [[1, 0]], 10), null);
  assert.ok(adventureTravelMotion(false, [0, 0], [[1, 0]], 10).points.length === 2);
  const hit = hitRectangle(10, 10, 0.5);
  assert.ok(hit.width * 0.5 >= 44 && hit.height * 0.5 >= 44);
  const cover = usefulMapFraction([1672, 940], 826, 375, [800, 400]);
  assert.ok(cover.fraction >= 0.8);
  assert.equal(cover.edgesCovered, true);
  for (const [width, height] of [[825, 375], [933, 424], [1280, 720]]) {
    assert.equal(usefulMapFraction([1672, 940], width, height).edgesCovered, true);
  }
});

function svgNode(name, values = {}) {
  const attributes = new Map(Object.entries(values).map(([key, value]) => [key, String(value)]));
  const node = {
    name,
    childNodes: [],
    parent: null,
    append(...nodes) {
      for (const child of nodes) {
        if (child?.parent) {
          const list = child.parent.childNodes;
          const index = list.indexOf(child);
          if (index >= 0) list.splice(index, 1);
        }
        if (child) child.parent = node;
        node.childNodes.push(child);
      }
    },
    getAttribute(key) { return attributes.get(key) ?? null; },
    setAttribute(key, value) { attributes.set(key, String(value)); },
    removeAttribute(key) { attributes.delete(key); },
    querySelector(selector) {
      const wanted = selector.match(/data-joint="([^"]+)"/)?.[1];
      const walkNode = current => {
        if (wanted && current.getAttribute?.('data-joint') === wanted) return current;
        for (const child of current.childNodes || []) {
          const found = walkNode(child);
          if (found) return found;
        }
        return null;
      };
      return walkNode(node);
    },
  };
  return node;
}

function findDrawn(node, predicate) {
  if (predicate(node)) return node;
  for (const child of node.childNodes || []) {
    const found = findDrawn(child, predicate);
    if (found) return found;
  }
  return null;
}

function walk(initial, map, destination, idPrefix) {
  let state = initial;
  for (let sequence = 0; sequence < 240; sequence += 1) {
    if (state.adventure.x === destination[0] && state.adventure.y === destination[1]) return state;
    if (state.adventure.pendingEncounter) {
      state.adventure.resolvedGuards.push(state.adventure.pendingEncounter.cell.join(','));
      state.adventure.pendingEncounter = null;
    }
    if (state.adventure.moves < 1) {
      state = command(state, { id: `${idPrefix}-day-${sequence}`, type: 'END_DAY', payload: {} }, 1000, data);
      continue;
    }
    const route = routeTo(map, [state.adventure.x, state.adventure.y], destination);
    const path = [];
    let cost = 0;
    let from = [state.adventure.x, state.adventure.y];
    for (const cell of route.cells) {
      const step = stepCost(map, from, cell);
      if (cost + step > state.adventure.moves) break;
      path.push(cell);
      cost += step;
      from = cell;
    }
    if (!path.length) {
      state = command(state, { id: `${idPrefix}-day-${sequence}`, type: 'END_DAY', payload: {} }, 1000, data);
      continue;
    }
    state = command(state, { id: `${idPrefix}-step-${sequence}`, type: 'MOVE', payload: { path } }, 1000, data);
  }
  assert.deepEqual([state.adventure.x, state.adventure.y], destination);
  return state;
}
