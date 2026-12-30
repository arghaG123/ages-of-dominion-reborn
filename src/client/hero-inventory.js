export function filterHeroInventoryItems(items, filter = 'all') {
  const inventory = Array.isArray(items) ? items : [];
  if (filter === 'all') return inventory;
  return inventory.filter(item => item?.slot === filter);
}

export function resolveVisibleHeroInventoryItem(visibleItems, selectedId = null) {
  const items = Array.isArray(visibleItems) ? visibleItems : [];
  return items.find(item => item && item.id === selectedId) || items[0] || null;
}
