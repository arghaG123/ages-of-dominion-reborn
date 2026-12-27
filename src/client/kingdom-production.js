// Presentation mirror of BUILD's existing job duration. Core timing remains authoritative.
export function constructionDurationMs(building, level, payment) {
  const total = Object.values(payment || {}).reduce((sum, amount) => sum + amount, 0);
  return building === 'quarry' && level === 0
    ? 3000
    : Math.round(3000 + Math.min(1, Math.max(0, (total - 300) / 2200)) * 5000);
}

export function formatConstructionDuration(durationMs) {
  const seconds = Number((Math.ceil(durationMs / 100) / 10).toFixed(1));
  const value = Number.isInteger(seconds) ? String(seconds) : seconds.toFixed(1);
  return value + ' ' + (seconds === 1 ? 'second' : 'seconds');
}

export function plotProduction(state, plotId, rateFor) {
  const plot = state?.plots?.find(item => item.id === plotId);
  if (!plot?.type || plot.level < 1 || typeof rateFor !== 'function') return null;

  const total = rateFor(state);
  const withoutPlot = rateFor({ ...state, plots: state.plots.filter(item => item.id !== plotId) });
  for (const [resource, amount] of Object.entries(total || {})) {
    const rate = amount - (withoutPlot?.[resource] || 0);
    if (rate > 0.000001) return { resource, rate };
  }
  return null;
}

/**
 * Formats an internal plot identifier into a player-facing site label.
 * @param {string} plotId
 * @returns {string}
 */
export function kingdomSiteLabel(plotId) {
  if (plotId === 'townhall') return 'Town Hall';
  if (plotId === 'wall' || plotId === 'walls') return 'Kingdom Walls';
  const match = typeof plotId === 'string' && /^P(\d+)$/i.exec(plotId);
  if (match) return `Build Site ${Number(match[1])}`;
  return String(plotId || 'Build Site');
}

const PRODUCER_PER_LEVEL = Object.freeze({
  farm: { resource: 'Food', rate: 0.55 },
  lumber: { resource: 'Wood', rate: 0.45 },
  quarry: { resource: 'Stone', rate: 0.35 },
  mine: { resource: 'Gold', rate: 0.25 },
});

export const PRODUCER_BY_RESOURCE = Object.freeze({
  food: Object.freeze({ building: 'farm', label: 'Farm', rate: 0.55 }),
  wood: Object.freeze({ building: 'lumber', label: 'Lumber Camp', rate: 0.45 }),
  stone: Object.freeze({ building: 'quarry', label: 'Quarry', rate: 0.35 }),
  gold: Object.freeze({ building: 'mine', label: 'Gold Mine', rate: 0.25 }),
});

export const AGE_INCOME_CAP_HOURS = Object.freeze([8, 7, 6, 5, 4, 3.5, 3, 3]);

/**
 * Returns the maximum credited passive-income window (in seconds) for a given campaign age.
 * @param {number} age
 * @param {readonly number[]} [caps]
 * @returns {number}
 */
export function incomeCapSecondsForAge(age, caps = AGE_INCOME_CAP_HOURS) {
  const index = Number.isInteger(age) ? Math.max(0, Math.min(caps.length - 1, age)) : 0;
  return (Number(caps[index]) || 0) * 3600;
}

/**
 * Extracts future per-second rate increases from active producer build jobs.
 * @param {object} state
 * @param {number} [now]
 * @returns {Array<{ atSeconds: number, deltaRates: Record<string, number> }>}
 */
export function scheduledRateChanges(state, now = state?.clock ?? 0) {
  const jobs = Array.isArray(state?.buildJobs) ? state.buildJobs : [];
  const changes = [];
  for (const job of jobs) {
    const producer = PRODUCER_PER_LEVEL[job?.type];
    if (!producer || !Number.isFinite(job?.completesAt)) continue;
    const atSeconds = Math.max(0, (job.completesAt - now) / 1000);
    const key = producer.resource.toLowerCase();
    changes.push({ atSeconds, deltaRates: { [key]: producer.rate } });
  }
  return changes.sort((a, b) => a.atSeconds - b.atSeconds);
}

function secondsForResourceDeficit(deficit, initialRate, changes, capSeconds) {
  let remaining = deficit;
  let elapsed = 0;
  let rate = Math.max(0, Number(initialRate) || 0);
  const effectiveCap = Number.isFinite(capSeconds) ? Math.max(0, capSeconds) : Infinity;

  for (const change of changes) {
    if (change.atSeconds > effectiveCap) break;
    const dt = Math.max(0, change.atSeconds - elapsed);
    if (dt > 0 && rate > 0) {
      const gained = rate * dt;
      if (gained + 1e-12 >= remaining) {
        return { seconds: Math.ceil(elapsed + remaining / rate - 1e-12), capped: false, hasRate: true };
      }
      remaining -= gained;
    }
    elapsed = Math.max(elapsed, change.atSeconds);
    rate = Math.max(0, rate + change.delta);
  }

  if (remaining <= 1e-12) {
    return { seconds: Math.ceil(elapsed - 1e-12), capped: false, hasRate: true };
  }
  if (rate <= 0) {
    return { seconds: Infinity, capped: false, hasRate: false };
  }
  const timeNeeded = elapsed + remaining / rate;
  if (timeNeeded > effectiveCap + 1e-12) {
    return { seconds: Infinity, capped: true, hasRate: true };
  }
  // When no rate change occurred before completion, match Math.ceil(deficit / rate) directly.
  const exactSeconds = elapsed === 0
    ? Math.ceil(deficit / rate)
    : Math.ceil(timeNeeded - 1e-12);
  return { seconds: exactSeconds, capped: false, hasRate: true };
}

/**
 * Computes wait-to-afford timing and missing producer diagnostics for a cost map.
 * Accounts for optional scheduled rate changes (e.g. completing producers) and income caps.
 * @param {Record<string, number>} resources
 * @param {Record<string, number>} costMap
 * @param {Record<string, number>} ratesMap
 * @param {object} [options]
 * @param {number} [options.capSeconds=Infinity]
 * @param {Array<{ atSeconds: number, deltaRates: Record<string, number> }>} [options.rateChanges]
 * @returns {{
 *   affordable: boolean,
 *   seconds: number,
 *   capped: boolean,
 *   missingProducers: string[],
 *   deficits: Record<string, number>,
 *   bottleneck: { resource: string, deficit: number, rate: number, seconds: number, capped: boolean, missingProducer: boolean } | null
 * }}
 */
export function secondsUntilAffordable(resources, costMap, ratesMap, options = {}) {
  const capSeconds = options?.capSeconds ?? Infinity;
  const rawChanges = Array.isArray(options?.rateChanges) ? options.rateChanges : [];
  const deficits = {};
  const missingProducers = [];
  let maxSeconds = 0;
  let anyCapped = false;
  let bottleneck = null;

  for (const [resource, rawNeed] of Object.entries(costMap || {})) {
    const need = Number(rawNeed) || 0;
    const have = Number(resources?.[resource]) || 0;
    const deficit = need - have;
    if (deficit <= 0) continue;

    deficits[resource] = deficit;
    const rate = Math.max(0, Number(ratesMap?.[resource]) || 0);
    const resChanges = rawChanges
      .filter(entry => Number.isFinite(entry?.atSeconds) && entry.atSeconds >= 0 && Number.isFinite(entry?.deltaRates?.[resource]))
      .map(entry => ({ atSeconds: entry.atSeconds, delta: entry.deltaRates[resource] }))
      .sort((a, b) => a.atSeconds - b.atSeconds);

    const outcome = secondsForResourceDeficit(deficit, rate, resChanges, capSeconds);
    const missingProducer = !outcome.hasRate;
    if (missingProducer) missingProducers.push(resource);
    if (outcome.capped) anyCapped = true;
    if (outcome.seconds > maxSeconds) maxSeconds = outcome.seconds;

    const candidate = {
      resource,
      deficit,
      rate,
      seconds: outcome.seconds,
      capped: outcome.capped,
      missingProducer,
    };
    if (!bottleneck
      || (candidate.missingProducer && !bottleneck.missingProducer)
      || (candidate.missingProducer === bottleneck.missingProducer && candidate.capped && !bottleneck.capped)
      || (candidate.missingProducer === bottleneck.missingProducer && candidate.capped === bottleneck.capped && candidate.seconds > bottleneck.seconds)) {
      bottleneck = candidate;
    }
  }

  const affordable = Object.keys(deficits).length === 0;
  const seconds = affordable ? 0 : (missingProducers.length > 0 || anyCapped ? Infinity : maxSeconds);
  return {
    affordable,
    seconds,
    capped: anyCapped,
    missingProducers,
    deficits,
    bottleneck,
  };
}

/**
 * Formats an affordability wait duration into a concise player-facing string.
 * @param {number} seconds
 * @returns {string}
 */
export function formatWaitDuration(seconds) {
  if (!Number.isFinite(seconds)) return 'Unavailable';
  const total = Math.max(0, Math.ceil(seconds));
  if (total === 0) return 'Now';
  if (total < 60) return `${total}s`;
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

/**
 * Summarizes wait-to-afford, missing producers, and income cap status for a campaign state.
 * @param {object} state
 * @param {Record<string, number>} costMap
 * @param {(state: object) => Record<string, number>} rateFor
 * @param {object} [options]
 * @returns {ReturnType<typeof secondsUntilAffordable> & { summary: string, missingBuildings: string[] }}
 */
export function affordabilityDetail(state, costMap, rateFor, options = {}) {
  const ratesMap = typeof rateFor === 'function' ? rateFor(state) : (options.ratesMap || {});
  const now = options.now ?? state?.clock ?? 0;
  const rateChanges = options.rateChanges ?? scheduledRateChanges(state, now);
  const capSeconds = options.capSeconds ?? (options.respectIncomeCap ? incomeCapSecondsForAge(state?.age ?? 0) : Infinity);
  const result = secondsUntilAffordable(state?.resources || {}, costMap, ratesMap, { capSeconds, rateChanges });
  const missingBuildings = result.missingProducers
    .map(res => PRODUCER_BY_RESOURCE[res]?.label)
    .filter(Boolean);

  let summary;
  if (result.affordable) {
    summary = 'Affordable now';
  } else if (result.missingProducers.length > 0) {
    const parts = result.missingProducers.map(res => {
      const info = PRODUCER_BY_RESOURCE[res];
      const name = res[0].toUpperCase() + res.slice(1);
      return info ? `Build ${info.label} for ${name}` : `No ${name} producer`;
    });
    summary = parts.join(' · ');
  } else if (result.capped) {
    const capHours = Number((capSeconds / 3600).toFixed(1).replace(/\.0$/, ''));
    summary = `Exceeds ${capHours}h income cap`;
  } else {
    const wait = formatWaitDuration(result.seconds);
    const resName = result.bottleneck?.resource
      ? result.bottleneck.resource[0].toUpperCase() + result.bottleneck.resource.slice(1)
      : '';
    summary = resName ? `Affordable in ~${wait} (${resName})` : `Affordable in ~${wait}`;
  }

  return { ...result, missingBuildings, summary };
}

/**
 * Computes a concise, data-driven production or unlock summary for building/upgrading a site.
 * @param {string} type
 * @param {number} [currentLevel=0]
 * @param {number} [age=0]
 * @param {object} [data=null]
 * @returns {string}
 */
export function buildingBenefitSummary(type, currentLevel = 0, age = 0, data = null) {
  const nextLevel = Math.max(1, (Number.isInteger(currentLevel) ? currentLevel : 0) + 1);
  const producer = PRODUCER_PER_LEVEL[type];
  if (producer) {
    const total = (producer.rate * nextLevel).toFixed(2).replace(/\.?0+$/, '');
    return currentLevel > 0
      ? `+${producer.rate} ${producer.resource}/s (${total}/s total)`
      : `+${producer.rate} ${producer.resource}/s`;
  }
  if (type === 'barracks') {
    const slots = 2 + nextLevel;
    const starterUnit = data?.ROLES?.melee?.names?.[age];
    if (currentLevel === 0 && starterUnit) return `+1 Army Slot · Unlocks ${starterUnit}`;
    return `+1 Army Slot (${slots} total)`;
  }
  if (type === 'workshop') {
    return `+1 Tower Slot (${2 + nextLevel} total)`;
  }
  if (type === 'hall') {
    return currentLevel > 0
      ? `+15% Hero XP (+${15 * nextLevel}% total)`
      : '+15% Hero XP';
  }
  if (type === 'armory') {
    const nextCap = Math.min(3, Math.floor((nextLevel - 1) / 2));
    const prevCap = currentLevel > 0 ? Math.min(3, Math.floor((currentLevel - 1) / 2)) : -1;
    const qualName = data?.QUAL?.[nextCap]?.n || ['Crude', 'Fine', 'Master', 'Relic'][nextCap] || 'Crude';
    if (currentLevel === 0) return `Unlocks Forge (${qualName})`;
    if (nextCap > prevCap) return `Unlocks ${qualName} gear`;
    return `Armory Lv ${nextLevel}`;
  }
  if (type === 'walls') {
    const gateHpTotal = 400 + 180 * nextLevel + 60 * (Number.isInteger(age) ? age : 0);
    return `+180 Gate HP (${gateHpTotal} total)`;
  }
  if (type === 'townhall') {
    if (age < 7 && nextLevel >= age + 2) {
      const nextAgeName = data?.AGES?.[age + 1]?.n || 'Next Age';
      return `Unlocks ${nextAgeName}`;
    }
    return `Realm seat Lv ${nextLevel}`;
  }
  return data?.BUILDINGS?.[type]?.d || '';
}
