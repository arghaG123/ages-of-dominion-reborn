export function defenseWaveLabel(session) {
  const total = Number.isSafeInteger(session?.waves) && session.waves > 0 ? session.waves : 0;
  const cleared = Number.isSafeInteger(session?.clearedWaves) && session.clearedWaves >= 0 ? session.clearedWaves : 0;
  if (!total) return 'Wave unavailable';
  const active = session.status === 'ACTIVE' && !session.pendingSettlement;
  const number = Math.min(total, cleared + (active ? 1 : 0));
  return active ? `Wave ${number} of ${total}` : `Waves cleared ${number} of ${total}`;
}

export function defenseWaveProgress(session) {
  const totalWaves = Number.isSafeInteger(session?.waves) && session.waves > 0 ? session.waves : 0;
  const cleared = Number.isSafeInteger(session?.clearedWaves) && session.clearedWaves >= 0 ? session.clearedWaves : 0;
  if (!session || !totalWaves) {
    return { waveIndex: 0, totalWaves: 0, waveDefeated: 0, waveTotal: 0, waveRatio: 0, overallRatio: 0, label: 'Preparation' };
  }
  const active = session.status === 'ACTIVE' && !session.pendingSettlement;
  const waveIndex = Math.min(totalWaves - 1, cleared);
  const queue = Array.isArray(session.queue) ? session.queue : [];
  const members = queue.filter(enemy => enemy.wave === waveIndex);
  const waveTotal = members.length;
  const waveDefeated = members.filter(enemy => enemy.spawned && enemy.hp <= 0).length;
  const waveRatio = waveTotal > 0 ? Math.max(0, Math.min(1, waveDefeated / waveTotal)) : (cleared >= totalWaves ? 1 : 0);
  const overallRatio = Math.max(0, Math.min(1, (cleared + (active ? waveRatio : 0)) / totalWaves));
  const number = Math.min(totalWaves, cleared + (active ? 1 : 0));
  const label = session.practice === 'endless'
    ? (active ? `Wave ${cleared + 1} · ${waveDefeated}/${waveTotal}` : `${cleared} cleared`)
    : (active ? `Wave ${number}/${totalWaves} · ${waveDefeated}/${waveTotal}` : `Cleared ${number}/${totalWaves}`);
  return { waveIndex, totalWaves, waveDefeated, waveTotal, waveRatio, overallRatio, label };
}

export function defenseBlastStatus(session, mana = 0, maxMana = 0) {
  const cost = 40;
  const mp = Math.max(0, Math.floor(Number(mana) || 0));
  const cap = Math.max(mp, Math.floor(Number(maxMana) || 0));
  if (!session || session.status !== 'ACTIVE') {
    return { ready: false, mana: mp, maxMana: cap, cost, ratio: 0, label: 'Blast unavailable', detail: 'Start defense to cast Hero Blast.' };
  }
  if (!session.heroDeployed) {
    return { ready: false, mana: mp, maxMana: cap, cost, ratio: 0, label: 'Blast: Deploy Hero', detail: 'Deploy Hero to unlock Blast (40 MP).' };
  }
  if ((session.heroHp ?? 1) <= 0) {
    return { ready: false, mana: mp, maxMana: cap, cost, ratio: 0, label: 'Blast: Hero fallen', detail: 'Deployed hero is incapacitated.' };
  }
  const ratio = Math.max(0, Math.min(1, mp / cost));
  if (mp < cost) {
    return { ready: false, mana: mp, maxMana: cap, cost, ratio, label: `Blast ${mp}/${cost} MP`, detail: `Need ${cost} mana (${mp}/${cap} MP).` };
  }
  const cooldown = Number.isFinite(session.heroCooldown) && session.heroCooldown > 0.05 ? session.heroCooldown : 0;
  return {
    ready: true,
    mana: mp,
    maxMana: cap,
    cost,
    ratio: 1,
    label: cooldown > 0 ? `Blast Ready · ${mp} MP` : `Blast Ready · ${mp} MP`,
    detail: `${cost} mana (${mp}/${cap} MP). Aim on field or cast at hero.`,
  };
}

export function shouldAutoPauseDefense({
  view = 'defense',
  suspended = false,
  hidden = false,
  menuSheet = false,
  resourceSheet = false,
  siteChoices = null,
  pendingBuild = null,
  retreatArmed = false,
  confirmDialogOpen = false,
  buildConfirmVisible = false,
  retreatVisible = false,
  panelSheet = '',
} = {}) {
  return Boolean(
    suspended
    || hidden
    || view !== 'defense'
    || menuSheet
    || resourceSheet
    || siteChoices
    || pendingBuild
    || retreatArmed
    || confirmDialogOpen
    || buildConfirmVisible
    || retreatVisible
    || ['menu', 'resources', 'sites'].includes(panelSheet)
  );
}
