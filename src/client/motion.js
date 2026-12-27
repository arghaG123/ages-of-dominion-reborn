// Presentation clock. Simulation time advances only while the page is active.
// Reduced motion and background freeze the render sample. This is not a device frame-rate claim.

export function createFrameClock({ paused, onFrame, requestFrame = globalThis.requestAnimationFrame, cancelFrame = globalThis.cancelAnimationFrame, now = () => globalThis.performance.now() } = {}) {
  let handle = 0;
  let last = 0;
  let sim = 0;
  const sample = { sim: 0, render: 0, dt: 0, paused: true };
  function frame(stamp) {
    const t = stamp ?? now();
    const dt = last ? Math.min(0.05, Math.max(0, (t - last) / 1000)) : 0;
    last = t;
    const hold = Boolean(paused?.());
    if (!hold) sim += dt;
    sample.sim = sim;
    sample.render = sim;
    sample.dt = hold ? 0 : dt;
    sample.paused = hold;
    onFrame?.(sample);
    handle = requestFrame(frame);
  }
  return {
    start() {
      if (handle) return;
      last = 0;
      handle = requestFrame(frame);
    },
    stop() {
      if (handle && cancelFrame) cancelFrame(handle);
      handle = 0;
    },
    sample() { return { ...sample }; },
  };
}

const CORNER_BLEND = 0.35;

// Overhead map facing. +x is east, +y is south. Pure south/north use the east pair
// when dx is 0; pure east/west use the south (front) pair when dy is 0.
export function travelCompass(dx, dy) {
  const east = !(dx < 0);
  const south = !(dy < 0);
  if (east && south) return 'se';
  if (!east && south) return 'sw';
  if (east) return 'ne';
  return 'nw';
}

function travelFacing(points, index) {
  const last = points.length - 2;
  if (last < 0) return 'se';
  let cursor = index;
  if (cursor < 0) cursor = 0;
  if (cursor > last) cursor = last;
  const compassAt = (i) => {
    const dx = points[i + 1][0] - points[i][0];
    const dy = points[i + 1][1] - points[i][1];
    if (dx === 0 && dy === 0) return null;
    return travelCompass(dx, dy);
  };
  const here = compassAt(cursor);
  if (here) return here;
  for (let i = cursor - 1; i >= 0; i -= 1) {
    const facing = compassAt(i);
    if (facing) return facing;
  }
  for (let i = cursor + 1; i <= last; i += 1) {
    const facing = compassAt(i);
    if (facing) return facing;
  }
  return 'se';
}

function cornerCuts(prev, corner, next) {
  const inX = corner[0] - prev[0];
  const inY = corner[1] - prev[1];
  const outX = next[0] - corner[0];
  const outY = next[1] - corner[1];
  if ((inX === 0 && inY === 0) || (outX === 0 && outY === 0)) return false;
  const cross = inX * outY - inY * outX;
  const dot = inX * outX + inY * outY;
  return !(cross <= 1e-9 && cross >= -1e-9 && dot > 0);
}

export function travelSample(points, u) {
  if (!Array.isArray(points) || points.length === 0) throw new Error('Empty travel');
  const start = points[0];
  const span = points.length - 1;
  if (points.length === 1 || u <= 0) {
    return {
      x: start[0] + 0.5,
      y: start[1] + 0.5,
      facing: span > 0 ? travelFacing(points, 0) : 'se',
      moving: false,
      index: 0,
    };
  }
  const last = points[span];
  if (u >= 1) {
    return {
      x: last[0] + 0.5,
      y: last[1] + 0.5,
      facing: travelFacing(points, span - 1),
      moving: false,
      index: span - 1,
    };
  }
  const clamped = u > 0.999999 ? 0.999999 : u;
  const scaled = clamped * span;
  const index = Math.min(span - 1, Math.floor(scaled));
  let x = 0;
  let y = 0;
  let cut = false;
  if (span > 1) {
    for (let joint = 1; joint < span; joint += 1) {
      const delta = scaled - joint;
      const gap = delta < 0 ? -delta : delta;
      if (gap > CORNER_BLEND) continue;
      const prev = points[joint - 1];
      const corner = points[joint];
      const next = points[joint + 1];
      if (!cornerCuts(prev, corner, next)) continue;
      const t = (scaled - (joint - CORNER_BLEND)) / (CORNER_BLEND * 2);
      const omt = 1 - t;
      const q0x = corner[0] + (prev[0] - corner[0]) * CORNER_BLEND;
      const q0y = corner[1] + (prev[1] - corner[1]) * CORNER_BLEND;
      const q1x = corner[0] + (next[0] - corner[0]) * CORNER_BLEND;
      const q1y = corner[1] + (next[1] - corner[1]) * CORNER_BLEND;
      x = omt * omt * q0x + 2 * omt * t * corner[0] + t * t * q1x;
      y = omt * omt * q0y + 2 * omt * t * corner[1] + t * t * q1y;
      cut = true;
      break;
    }
  }
  if (!cut) {
    const f = scaled - index;
    const a = points[index];
    const b = points[index + 1];
    x = a[0] + (b[0] - a[0]) * f;
    y = a[1] + (b[1] - a[1]) * f;
  }
  return {
    x: x + 0.5,
    y: y + 0.5,
    facing: travelFacing(points, index),
    moving: true,
    index,
  };
}

export function travelProgress(started, now, duration) {
  if (!(duration > 0)) return 1;
  return Math.max(0, Math.min(1, (now - started) / duration));
}

// Slow to leave and slow to arrive. Exact identity at 0, 1/4, 1/2, 3/4, and 1
// so a straight sample at those clock points stays on the linear position.
export function heroTravelEase(u) {
  const t = u > 0 ? (u < 1 ? u : 1) : 0;
  const bend = t * (t - 0.25) * (t - 0.5) * (t - 0.75) * (t - 1);
  return t - (32 / 3) * bend;
}
