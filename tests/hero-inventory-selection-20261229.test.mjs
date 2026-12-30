import test from 'node:test';
import assert from 'node:assert/strict';
import { filterHeroInventoryItems, resolveVisibleHeroInventoryItem } from '../src/client/hero-inventory.js';

const inventory = [
  { id: 'sword-1', kind: 'gear', slot: 'weapon', name: 'Knight Blade' },
  { id: 'boots-1', kind: 'gear', slot: 'boots', name: 'Iron Sabatons' },
  { id: 'helm-1', kind: 'gear', slot: 'helm', name: 'Iron Sallet' },
  { id: 'boots-2', kind: 'gear', slot: 'boots', name: 'Iron Sabatons' },
];

test('Hero inventory filter limits items to the active visible slot', () => {
  assert.deepEqual(filterHeroInventoryItems(inventory, 'boots').map(item => item.id), ['boots-1', 'boots-2']);
  assert.deepEqual(filterHeroInventoryItems(inventory, 'weapon').map(item => item.id), ['sword-1']);
  assert.deepEqual(filterHeroInventoryItems(inventory, 'artifact'), []);
  assert.deepEqual(filterHeroInventoryItems(inventory, 'all').map(item => item.id), inventory.map(item => item.id));
});

test('Hero inventory selection preserves the exact visible item ID when names match', () => {
  const boots = filterHeroInventoryItems(inventory, 'boots');
  assert.equal(resolveVisibleHeroInventoryItem(boots, 'boots-2')?.id, 'boots-2');
  assert.equal(resolveVisibleHeroInventoryItem(boots, 'boots-1')?.id, 'boots-1');
});

test('Hero inventory selection falls back to the first visible item after a filter change', () => {
  const boots = filterHeroInventoryItems(inventory, 'boots');
  assert.equal(resolveVisibleHeroInventoryItem(boots, 'sword-1')?.id, 'boots-1');
});

test('Hero inventory selection clears when the active filter has no visible items', () => {
  assert.equal(resolveVisibleHeroInventoryItem(filterHeroInventoryItems(inventory, 'accessory'), 'sword-1'), null);
  assert.equal(resolveVisibleHeroInventoryItem([], 'boots-1'), null);
});

test('Hero inventory actions can only resolve the selected item from the visible list', () => {
  const boots = filterHeroInventoryItems(inventory, 'boots');
  const selected = resolveVisibleHeroInventoryItem(boots, 'sword-1');
  assert.equal(selected?.id, 'boots-1');
  assert.notEqual(selected?.id, 'sword-1');
});
