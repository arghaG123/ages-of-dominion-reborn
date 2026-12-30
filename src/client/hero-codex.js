const SKILL_EFFECTS = Object.freeze({
  offense: ['No melee damage bonus', '+10% melee damage', '+20% melee damage', '+30% melee damage'],
  archery: ['No shooter damage bonus', '+10% shooter damage', '+25% shooter damage', '+50% shooter damage'],
  armorer: ['No damage reduction', '-5% damage taken', '-10% damage taken', '-15% damage taken'],
  wisdom: ['No spell tier unlocked', 'Unlocks level 2 spells', 'Unlocks level 3 spells', 'Unlocks level 4 spells'],
  leadership: ['No morale bonus', '+1 morale', '+2 morale', '+3 morale'],
  luck: ['No luck bonus', '+1 luck', '+2 luck', '+3 luck'],
  tactics: ['No extra deployment rows', '+1 deployment row', '+2 deployment rows', '+3 deployment rows'],
  logistics: ['No extra region moves', '+1 region move', '+2 region moves', '+3 region moves'],
  firstaid: ['No post-battle recovery', 'Recover 15% of losses', 'Recover 30% of losses', 'Recover 45% of losses'],
});

export function heroSkillRankEffect(skillId, rank) {
  const effects = SKILL_EFFECTS[skillId];
  if (!effects) return 'No effect configured';
  const normalizedRank = Math.min(3, Math.max(0, Math.trunc(Number(rank) || 0)));
  return effects[normalizedRank];
}
