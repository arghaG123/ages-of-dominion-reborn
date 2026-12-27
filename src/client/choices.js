// The armed control is the one that received pointerdown. A later layout tick must not retarget it.
export function armedChoice(armedId, releasedId) {
  if (armedId) return armedId;
  return releasedId || null;
}

import { isValidChallengeLabel, LABEL_ERROR } from '../core/challenge.js';

export function parseChallenge(seedText, code) {
  if (!/^\d+$/.test(String(seedText ?? '').trim())) return { error: 'Seed must be an integer from 0 to 4294967295.' };
  const seed = Number(seedText);
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return { error: 'Seed must be an integer from 0 to 4294967295.' };
  if (typeof code !== 'string' || !isValidChallengeLabel(code)) return { error: LABEL_ERROR };
  return { seed, code };
}
