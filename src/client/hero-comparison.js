import { heroStats } from '../core/rules.js';

export const HERO_COMPARISON_STATS = Object.freeze([
  ['atk', 'Attack'],
  ['def', 'Defense'],
  ['pow', 'Power'],
  ['kno', 'Knowledge'],
  ['move', 'Movement'],
  ['morale', 'Morale'],
  ['luck', 'Luck'],
  ['shootBon', 'Ranged'],
  ['hpBon', 'Health'],
  ['spdBon', 'Speed'],
]);

export function computeComparisonDeltas(state, data, bagItem) {
  const slot = bagItem?.slot;
  if (!state?.hero?.equip || !data?.ARTIFACTS || !slot || !(slot in state.hero.equip)) return [];
  const before = heroStats(state, data);
  const projectedState = {
    ...state,
    hero: {
      ...state.hero,
      equip: { ...state.hero.equip, [slot]: bagItem },
    },
  };
  const after = heroStats(projectedState, data);
  return HERO_COMPARISON_STATS.map(([key, label]) => ({
    key,
    label,
    before: Number(before[key] || 0),
    after: Number(after[key] || 0),
    delta: Number(after[key] || 0) - Number(before[key] || 0),
  })).filter(row => row.delta !== 0);
}
