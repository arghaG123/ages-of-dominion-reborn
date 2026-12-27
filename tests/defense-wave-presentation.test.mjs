import test from 'node:test';
import assert from 'node:assert/strict';
import { defenseBlastStatus, defenseWaveLabel, defenseWaveProgress, shouldAutoPauseDefense } from '../src/client/defense-wave-presentation.js';
import { defenseSummary } from '../src/client/screen-presentation.js';

test('active defense names the wave in progress rather than the number already cleared', () => {
  assert.equal(defenseWaveLabel({ status: 'ACTIVE', clearedWaves: 13, waves: 20 }), 'Wave 14 of 20');
});

test('a paused active session keeps its current wave label', () => {
  assert.equal(defenseWaveLabel({ status: 'ACTIVE', paused: true, clearedWaves: 3, waves: 6 }), 'Wave 4 of 6');
});

test('settled defense reports clears without inventing an active wave', () => {
  assert.equal(defenseWaveLabel({ status: 'RESOLVED', pendingSettlement: true, clearedWaves: 2, waves: 6 }), 'Waves cleared 2 of 6');
});

test('malformed wave horizons fail closed in presentation copy', () => {
  assert.equal(defenseWaveLabel({ status: 'ACTIVE', clearedWaves: 1, waves: 0 }), 'Wave unavailable');
});

test('defenseWaveProgress and defenseBlastStatus compute wave progress and Blast readiness', () => {
  const session = {
    status: 'ACTIVE',
    practice: 'siege',
    waves: 3,
    clearedWaves: 1,
    heroDeployed: true,
    heroHp: 400,
    queue: [
      { wave: 0, spawned: true, hp: 0 },
      { wave: 1, spawned: true, hp: 0 },
      { wave: 1, spawned: true, hp: 30 },
      { wave: 2, spawned: false, hp: 50 },
    ],
  };
  const progress = defenseWaveProgress(session);
  assert.equal(progress.waveDefeated, 1);
  assert.equal(progress.waveTotal, 2);
  assert.equal(progress.waveRatio, 0.5);
  assert.equal(progress.label, 'Wave 2/3 · 1/2');

  const lowMp = defenseBlastStatus(session, 25, 60);
  assert.equal(lowMp.ready, false);
  assert.equal(lowMp.label, 'Blast 25/40 MP');
  assert.equal(lowMp.ratio, 25 / 40);

  const ready = defenseBlastStatus(session, 50, 60);
  assert.equal(ready.ready, true);
  assert.equal(ready.label, 'Blast Ready · 50 MP');
  assert.equal(ready.ratio, 1);
});

test('shouldAutoPauseDefense pauses behind menus, resource sheets, dialogs, and non-defense views', () => {
  assert.equal(shouldAutoPauseDefense({ view: 'defense' }), false);
  assert.equal(shouldAutoPauseDefense({ view: 'defense', menuSheet: true }), true);
  assert.equal(shouldAutoPauseDefense({ view: 'defense', resourceSheet: true }), true);
  assert.equal(shouldAutoPauseDefense({ view: 'defense', confirmDialogOpen: true }), true);
  assert.equal(shouldAutoPauseDefense({ view: 'defense', retreatArmed: true }), true);
  assert.equal(shouldAutoPauseDefense({ view: 'defense', pendingBuild: { plotId: 'a' } }), true);
  assert.equal(shouldAutoPauseDefense({ view: 'defense', panelSheet: 'menu' }), true);
  for (const overlayView of ['settings', 'help', 'home', 'campaignMapSelect']) {
    assert.equal(shouldAutoPauseDefense({ view: overlayView }), true, `${overlayView} pauses defense`);
  }
  const summary = defenseSummary({ status: 'ACTIVE', paused: false, time: 5, core: 400, practice: 'siege', waves: 5, clearedWaves: 0 }, { autoPaused: true });
  assert.equal(summary.title, 'Auto-paused');
});
