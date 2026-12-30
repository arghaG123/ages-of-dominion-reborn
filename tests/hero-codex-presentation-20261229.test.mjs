import test from 'node:test';
import assert from 'node:assert/strict';
import { heroSkillRankEffect } from '../src/client/hero-codex.js';

test('Hero V5 codex presents each of the nine skills at all four ranks', () => {
  assert.equal(heroSkillRankEffect('offense', 0), 'No melee damage bonus');
  assert.equal(heroSkillRankEffect('offense', 3), '+30% melee damage');
  assert.equal(heroSkillRankEffect('archery', 2), '+25% shooter damage');
  assert.equal(heroSkillRankEffect('armorer', 1), '-5% damage taken');
  assert.equal(heroSkillRankEffect('wisdom', 3), 'Unlocks level 4 spells');
  assert.equal(heroSkillRankEffect('leadership', 2), '+2 morale');
  assert.equal(heroSkillRankEffect('luck', 1), '+1 luck');
  assert.equal(heroSkillRankEffect('tactics', 3), '+3 deployment rows');
  assert.equal(heroSkillRankEffect('logistics', 2), '+2 region moves');
  assert.equal(heroSkillRankEffect('firstaid', 3), 'Recover 45% of losses');
});

test('Hero V5 codex rank summary clamps invalid ranks and rejects unknown skills safely', () => {
  assert.equal(heroSkillRankEffect('offense', -4), 'No melee damage bonus');
  assert.equal(heroSkillRankEffect('offense', 99), '+30% melee damage');
  assert.equal(heroSkillRankEffect('offense', 1.9), '+10% melee damage');
  assert.equal(heroSkillRankEffect('unknown', 2), 'No effect configured');
});
