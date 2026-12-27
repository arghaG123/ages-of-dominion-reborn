// Realm weather, offscreen cloud shroud, ambient hooks, and reward bursts on canvas#adventure-fx.
// Pools and preset rows are allocated once; hot frame steps allocate nothing.

const POOL = 96;
const AMBIENT_MAX = 36;
const HOOF_POOL = 16;
const SPARK_POOL = 12;
const FADE_PUFF_MAX = 24;
const TAU = 6.283185307179586;

const fx = {
  canvas: null,
  world: null,
  ctx: null,
  width: 0,
  height: 0,
  phase: 0,
  preset: -1,
  poolW: 0,
  poolH: 0,
  worldId: '',
  gradPreset: -1,
  gradW: 0,
  gradH: 0,
};

const px = new Float64Array(POOL);
const py = new Float64Array(POOL);

const ambX = new Float64Array(AMBIENT_MAX);
const ambY = new Float64Array(AMBIENT_MAX);
const ambKind = new Uint8Array(AMBIENT_MAX);
let ambCount = 0;

const hoofX = new Float64Array(HOOF_POOL);
const hoofY = new Float64Array(HOOF_POOL);
const hoofVx = new Float64Array(HOOF_POOL);
const hoofVy = new Float64Array(HOOF_POOL);
const hoofLife = new Float64Array(HOOF_POOL);
let hoofCursor = 0;
let trailActive = false;
let trailX = 0;
let trailY = 0;
let trailSurface = 0;
const SURFACE_TINT = ['#c4b48a', '#f7fbff', '#9fd4ea', '#ff8a3d'];
let lastTrailX = -9999;
let lastTrailY = -9999;

const rsx = new Float64Array(SPARK_POOL);
const rsy = new Float64Array(SPARK_POOL);
const rvx = new Float64Array(SPARK_POOL);
const rvy = new Float64Array(SPARK_POOL);

const fadeX = new Float64Array(FADE_PUFF_MAX);
const fadeY = new Float64Array(FADE_PUFF_MAX);
const fadeR = new Float64Array(FADE_PUFF_MAX);
const fadeLife = new Float64Array(FADE_PUFF_MAX);

const REALM_IDS = [
  'grasslands',
  'tundra',
  'haunted-marsh',
  'desert-volcano',
  'underworld',
  'feywild',
  'archipelago',
  'mesa-savanna',
  'astral-peaks',
  'blood-moon',
  'jade-karst',
  'sunken-jungle',
];
const REALM_PRESET = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 1, 3, 8, 9]);

// motion is the integrator branch. Shared realms point at one row.
const BEHAVIOR = [
  { id: 'sunbeam-mist-glint', motion: 0, wind: 0.45, fall: 0.08, wobble: 1.4, count: 48, shape: 0, secondary: 5, rise: 0, size: 1.7 },
  { id: 'snow-wind-aurora', motion: 1, wind: 1.15, fall: 0.62, wobble: 0.8, count: 78, shape: 0, secondary: 1, rise: 0, size: 1.75 },
  { id: 'rain-low-fog', motion: 2, wind: 0.32, fall: 1.7, wobble: 0.1, count: 80, shape: 2, secondary: 2, rise: 0, size: 1.15 },
  { id: 'dust-ash-embers', motion: 3, wind: 1.35, fall: 0.42, wobble: 0.35, count: 72, shape: 1, secondary: 7, rise: 0.95, size: 1.9 },
  { id: 'floating-spores', motion: 4, wind: 0.12, fall: 0, wobble: 1.2, count: 54, shape: 0, secondary: 0, rise: 0.4, size: 2.8 },
  { id: 'drifting-petals', motion: 5, wind: 0.2, fall: 0.34, wobble: 1.9, count: 56, shape: 3, secondary: 0, rise: 0, size: 2.8 },
  { id: 'water-spray', motion: 6, wind: 0.22, fall: 0, wobble: 2.1, count: 52, shape: 0, secondary: 4, rise: 0.55, size: 1.4 },
  { id: 'dust-motes', motion: 7, wind: 0.58, fall: 0.07, wobble: 0.45, count: 56, shape: 1, secondary: 7, rise: 0, size: 1.0 },
  { id: 'karst-mist', motion: 8, wind: 0.1, fall: 0.02, wobble: 0.55, count: 36, shape: 0, secondary: 6, rise: 0, size: 3.4 },
  { id: 'canopy-shafts', motion: 9, wind: 0.16, fall: 0.18, wobble: 0.25, count: 44, shape: 0, secondary: 3, rise: 0, size: 1.7 },
];

const PRESET_N = BEHAVIOR.length;
const MOTION = new Float64Array(PRESET_N);
const WIND = new Float64Array(PRESET_N);
const FALL = new Float64Array(PRESET_N);
const WOBBLE = new Float64Array(PRESET_N);
const COUNT = new Float64Array(PRESET_N);
const SHAPE = new Float64Array(PRESET_N);
const SECOND = new Float64Array(PRESET_N);
const RISE = new Float64Array(PRESET_N);
const SIZE = new Float64Array(PRESET_N);
const ALPHA = new Float64Array([0.55, 0.8, 0.48, 0.45, 0.52, 0.7, 0.72, 0.44, 0.3, 0.55]);
const OUTDOOR_CLOUD_PRESETS = new Uint8Array([1, 0, 0, 0, 0, 1, 1, 1, 1, 1]);
const FILL = ['#fff1b8', '#f7fbff', '#d5e2ee', '#d9b178', '#8cf5df', '#f5b4d0', '#d9f6ff', '#e0c07a', '#d7e7ea', '#e8f7c4'];
const HOOF_TINT = ['#cbb894', '#e8f3ff', '#7d9286', '#e0a96d', '#9288b8', '#d2c29d', '#cce8f4', '#d8ba88', '#b8cbd0', '#96ad7c'];

let bi = 0;
while (bi < PRESET_N) {
  const row = BEHAVIOR[bi];
  MOTION[bi] = row.motion;
  WIND[bi] = row.wind;
  FALL[bi] = row.fall;
  WOBBLE[bi] = row.wobble;
  COUNT[bi] = row.count;
  SHAPE[bi] = row.shape;
  SECOND[bi] = row.secondary;
  RISE[bi] = row.rise;
  SIZE[bi] = row.size;
  bi += 1;
}

let outX = 0;
let outY = 0;

export const ADVENTURE_WEATHER_REALMS = REALM_IDS;

export function weatherPresetIndex(worldId) {
  return presetForId(worldId);
}

export function weatherBehavior(worldId) {
  return BEHAVIOR[presetForId(worldId)];
}

export function advancedX() {
  return outX;
}

export function advancedY() {
  return outY;
}

function presetForId(worldId) {
  let i = 0;
  while (i < REALM_IDS.length) {
    if (REALM_IDS[i] === worldId) return REALM_PRESET[i];
    i += 1;
  }
  const id = worldId || '';
  if (id.indexOf('tundra') >= 0 || id.indexOf('astral') >= 0 || id.indexOf('peak') >= 0 || id.indexOf('snow') >= 0) return 1;
  if (id.indexOf('marsh') >= 0 || id.indexOf('haunt') >= 0) return 2;
  if (id.indexOf('desert') >= 0 || id.indexOf('volcano') >= 0 || id.indexOf('blood') >= 0 || id.indexOf('ember') >= 0 || id.indexOf('ash') >= 0) return 3;
  if (id.indexOf('under') >= 0 || id.indexOf('spore') >= 0) return 4;
  if (id.indexOf('fey') >= 0 || id.indexOf('petal') >= 0) return 5;
  if (id.indexOf('archipelago') >= 0 || id.indexOf('spray') >= 0 || id.indexOf('island') >= 0) return 6;
  if (id.indexOf('mesa') >= 0 || id.indexOf('savanna') >= 0 || id.indexOf('mote') >= 0) return 7;
  if (id.indexOf('jade') >= 0 || id.indexOf('karst') >= 0) return 8;
  if (id.indexOf('jungle') >= 0 || id.indexOf('sunken') >= 0 || id.indexOf('canopy') >= 0) return 9;
  return 0;
}

function readRealm() {
  if (!fx.world) fx.world = document.getElementById('world');
  if (!fx.world) return '';
  return fx.world.getAttribute('data-adventure-world-id') || '';
}

function resetPool() {
  const w = fx.width || 1;
  const h = fx.height || 1;
  let i = 0;
  while (i < POOL) {
    px[i] = ((i * 173 + 37) % 1009) / 1009 * w;
    py[i] = ((i * 313 + 71) % 1013) / 1013 * h;
    i += 1;
  }
  fx.poolW = fx.width;
  fx.poolH = fx.height;
}

function bindRealm(worldId) {
  const next = presetForId(worldId);
  if (fx.worldId !== worldId) fx.worldId = worldId || '';
  if (fx.preset !== next || fx.poolW !== fx.width || fx.poolH !== fx.height) {
    fx.preset = next;
    resetPool();
  }
}

export function syncCanvasSize(width, height) {
  const w = width | 0;
  const h = height | 0;
  if (w < 1 || h < 1) return;
  if (typeof document === 'undefined' || !document.getElementById) return;
  if (!fx.canvas) fx.canvas = document.getElementById('adventure-fx');
  const canvas = fx.canvas;
  if (!canvas) return;
  if (fx.width !== w || fx.height !== h) {
    canvas.width = w;
    canvas.height = h;
    fx.width = w;
    fx.height = h;
    fx.ctx = canvas.getContext('2d');
    if (shroudCount > 0 || exploredCount > 0) {
      bakeCloudShroudOffscreen();
      presentVisitedShroud();
    }
  }
}

export function advanceParticle(preset, i, x, y, phase, dt) {
  const motion = MOTION[preset];
  const wind = WIND[preset];
  const fall = FALL[preset];
  const wobble = WOBBLE[preset];
  const rise = RISE[preset];
  if (motion === 0) {
    x += wind * dt * 20;
    y += Math.sin(phase * 0.7 + i) * wobble * dt * 6;
  } else if (motion === 1) {
    x += wind * dt * 34 + Math.sin(phase * 1.3 + i) * 10 * dt;
    y += fall * dt * 26;
  } else if (motion === 2) {
    x += wind * dt * 16;
    y += fall * dt * 80;
  } else if (motion === 3) {
    if ((i & 1) === 0) {
      x += wind * dt * 48;
      y += fall * dt * 10;
    } else {
      x += Math.sin(phase + i) * wobble * dt * 8;
      y -= rise * dt * 36;
    }
  } else if (motion === 4) {
    x += Math.sin(phase * 0.4 + i) * wobble * dt * 10;
    y -= rise * dt * 14;
  } else if (motion === 5) {
    x += Math.sin(phase * 1.7 + i) * wobble * dt * 18;
    y += fall * dt * 18;
  } else if (motion === 6) {
    x += wind * dt * 8;
    y -= rise * dt * 22 + Math.sin(phase * 2 + i) * wobble * dt * 4;
  } else if (motion === 7) {
    x += wind * dt * 12;
    y += fall * dt * 4 + Math.sin(phase * 0.5 + i) * wobble * dt;
  } else if (motion === 8) {
    x += wind * dt * 6;
    y += Math.sin(phase * 0.3 + i * 0.2) * wobble * dt * 2;
  } else {
    x += Math.sin(phase * 0.2 + i) * wind * dt * 14;
    y += fall * dt * 12;
  }
  outX = x;
  outY = y;
}

function paintBand(ctx, alpha, yFrac, hFrac, color) {
  const w = fx.width;
  const h = fx.height;
  if (w < 1 || h < 1) return;
  ctx.save();
  let i = 0;
  while (i < 3) {
    const cx = ((w * (0.22 + i * 0.33) + fx.phase * (10 + i * 3)) % (w * 1.4)) - w * 0.2;
    const cy = h * (yFrac + hFrac * (0.35 + (i % 2) * 0.28));
    const rx = w * (0.28 + (i % 2) * 0.08);
    const ry = h * Math.max(0.08, hFrac * 0.45);
    const grad = typeof ctx.createRadialGradient === 'function' ? ctx.createRadialGradient(cx, cy, ry * 0.1, cx, cy, rx) : null;
    if (grad) {
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha * 0.42;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      ctx.fill();
    }
    i += 1;
  }
  ctx.restore();
}

function paintBeams(ctx) {
  const w = fx.width;
  const h = fx.height;
  if (w < 1 || h < 1) return;
  ctx.save();
  let i = 0;
  while (i < 4) {
    const drift = Math.sin(fx.phase * 0.22 + i * 1.3) * w * 0.018;
    const topX = w * (0.08 + i * 0.21) + drift;
    const topW = w * 0.055;
    const skew = w * 0.22;
    const botW = w * 0.11;
    const grad = typeof ctx.createLinearGradient === 'function'
      ? ctx.createLinearGradient(topX, 0, topX + skew + botW * 0.4, h * 0.78)
      : null;
    if (grad) {
      grad.addColorStop(0, 'rgba(255, 236, 174, 0)');
      grad.addColorStop(0.28, 'rgba(255, 236, 174, 0.065)');
      grad.addColorStop(0.75, 'rgba(255, 236, 174, 0.025)');
      grad.addColorStop(1, 'rgba(255, 236, 174, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX, 0);
      ctx.lineTo(topX + topW, 0);
      ctx.lineTo(topX + skew + botW, h * 0.82);
      ctx.lineTo(topX + skew, h * 0.82);
      ctx.closePath();
      ctx.fill();
    }
    i += 1;
  }
  ctx.restore();
}

function paintAurora(ctx) {
  const w = fx.width;
  const h = fx.height;
  if (w < 1 || h < 1) return;
  const base = h * 0.14;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(12, h * 0.032);
  ctx.strokeStyle = '#7dffa8';
  ctx.globalAlpha = 0.13;
  ctx.beginPath();
  ctx.moveTo(0, base);
  let x = 0;
  while (x <= w) {
    ctx.lineTo(x, base + Math.sin(fx.phase * 0.35 + x * 0.011) * h * 0.032);
    x += 20;
  }
  ctx.stroke();
  ctx.lineWidth = Math.max(8, h * 0.022);
  ctx.strokeStyle = '#a5b4fc';
  ctx.globalAlpha = 0.1;
  ctx.beginPath();
  ctx.moveTo(0, base + 18);
  x = 0;
  while (x <= w) {
    ctx.lineTo(x, base + 18 + Math.sin(fx.phase * 0.24 + x * 0.009 + 1.1) * h * 0.026);
    x += 20;
  }
  ctx.stroke();
  ctx.restore();
}

function paintShafts(ctx) {
  const w = fx.width;
  const h = fx.height;
  if (w < 1 || h < 1) return;
  ctx.save();
  let i = 0;
  while (i < 3) {
    const drift = Math.sin(fx.phase * 0.18 + i) * w * 0.015;
    const topX = w * (0.2 + i * 0.22) + drift;
    const grad = typeof ctx.createLinearGradient === 'function'
      ? ctx.createLinearGradient(topX, 0, topX + w * 0.16, h * 0.9)
      : null;
    if (grad) {
      grad.addColorStop(0, 'rgba(218, 255, 152, 0)');
      grad.addColorStop(0.32, 'rgba(218, 255, 152, 0.075)');
      grad.addColorStop(1, 'rgba(218, 255, 152, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX, 0);
      ctx.lineTo(topX + w * 0.06, 0);
      ctx.lineTo(topX + w * 0.24, h * 0.92);
      ctx.lineTo(topX + w * 0.13, h * 0.92);
      ctx.closePath();
      ctx.fill();
    }
    i += 1;
  }
  ctx.restore();
}

function paintGlints(ctx) {
  ctx.save();
  ctx.fillStyle = '#f4fbff';
  let i = 0;
  while (i < 8) {
    const pulse = 0.25 + 0.45 * Math.abs(Math.sin(fx.phase * 1.6 + i * 1.1));
    ctx.globalAlpha = pulse;
    const x = fx.width * (0.14 + i * 0.1) + Math.sin(fx.phase * 1.4 + i) * 10;
    const y = fx.height * (0.52 + (i % 3) * 0.11);
    ctx.beginPath();
    ctx.arc(x, y, 1.5, 0, TAU);
    ctx.fill();
    i += 1;
  }
  ctx.restore();
}

function paintCloudShadows(ctx, preset) {
  if (!OUTDOOR_CLOUD_PRESETS[preset]) return;
  const w = fx.width;
  const h = fx.height;
  if (w < 1 || h < 1) return;
  ctx.save();
  let i = 0;
  while (i < 3) {
    const spanW = w * 1.5;
    const cx = ((w * (0.18 + i * 0.36) + fx.phase * (11 + i * 2.5)) % spanW) - w * 0.25;
    const cy = h * (0.24 + i * 0.26) + Math.sin(fx.phase * 0.14 + i * 1.7) * h * 0.03;
    const rx = w * (0.22 + (i % 2) * 0.07);
    const ry = h * (0.09 + (i % 2) * 0.03);
    const grad = typeof ctx.createRadialGradient === 'function' ? ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1) : null;
    if (grad) {
      grad.addColorStop(0, 'rgba(8, 16, 18, 0.14)');
      grad.addColorStop(0.55, 'rgba(8, 16, 18, 0.07)');
      grad.addColorStop(1, 'rgba(8, 16, 18, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    i += 1;
  }
  ctx.restore();
}

function paintMarshLightning(ctx) {
  const w = fx.width;
  const h = fx.height;
  if (w < 1 || h < 1) return;
  const cycle = fx.phase % 9.2;
  if (cycle > 0.16) return;
  const pulse = cycle < 0.07 ? cycle / 0.07 : (0.16 - cycle) / 0.09;
  const alpha = pulse * 0.22;
  if (alpha <= 0.01) return;
  const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, w * 0.2, h * 0.45) : null;
  if (!grad) return;
  ctx.save();
  grad.addColorStop(0, 'rgba(195, 224, 255, 0.9)');
  grad.addColorStop(0.45, 'rgba(165, 200, 245, 0.35)');
  grad.addColorStop(1, 'rgba(140, 180, 230, 0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h * 0.5);
  ctx.restore();
}

function paintSecondary(ctx, preset) {
  paintCloudShadows(ctx, preset);
  const kind = SECOND[preset];
  if (kind === 5) {
    paintBeams(ctx);
    paintBand(ctx, 0.12, 0.54, 0.26, '#e7f1f2');
  } else if (kind === 1) {
    paintAurora(ctx);
  } else if (kind === 2) {
    paintBand(ctx, 0.22, 0.64, 0.34, '#8ea4a0');
    paintMarshLightning(ctx);
  } else if (kind === 3) {
    paintShafts(ctx);
  } else if (kind === 4) {
    paintBand(ctx, 0.12, 0.56, 0.22, '#cceeff');
  } else if (kind === 6) {
    paintBand(ctx, 0.16, 0.22, 0.56, '#d5e4ea');
  } else if (kind === 7) {
    paintBand(ctx, 0.1, 0.36, 0.28, '#d9c4a0');
  }
}

function paintParticle(ctx, preset, i, x, y) {
  const shape = SHAPE[preset];
  const size = SIZE[preset];
  const motion = MOTION[preset];
  if (motion === 3 && (i & 1) === 1) {
    ctx.globalAlpha = 0.28 + 0.16 * Math.sin(fx.phase * 4 + i);
    ctx.fillStyle = '#ff6d24';
    ctx.beginPath();
    ctx.arc(x, y, size * 1.45, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#ffba52';
    ctx.beginPath();
    ctx.arc(x, y, size * 0.68, 0, TAU);
    ctx.fill();
    return;
  }
  if (motion === 4) {
    ctx.globalAlpha = 0.38 + 0.28 * Math.sin(fx.phase * 2.2 + i);
    ctx.fillStyle = (i & 1) === 0 ? '#6ef2d6' : '#b794f4';
    ctx.beginPath();
    ctx.arc(x, y, size * 0.85, 0, TAU);
    ctx.fill();
    return;
  }
  if (motion === 9) {
    const pulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(fx.phase * 2.8 + i * 1.3));
    ctx.globalAlpha = pulse * 0.35;
    ctx.fillStyle = '#bef264';
    ctx.beginPath();
    ctx.arc(x, y, size * 1.9, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#f4ffd6';
    ctx.beginPath();
    ctx.arc(x, y, size * 0.72, 0, TAU);
    ctx.fill();
    return;
  }
  ctx.globalAlpha = ALPHA[preset];
  ctx.fillStyle = FILL[preset];
  ctx.strokeStyle = FILL[preset];
  if (shape === 2) {
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + WIND[preset] * 6, y + size * 9);
    ctx.stroke();
  } else if (shape === 1) {
    ctx.fillRect(x, y, size * 2.4, size * 0.7);
  } else if (shape === 3) {
    ctx.beginPath();
    ctx.ellipse(x, y, size * 1.65, size * 0.68, 0.6 + (i % 5) * 0.2, 0, TAU);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
  }
}

function paintAmbientHooks(ctx) {
  let i = 0;
  while (i < ambCount) {
    const x = ambX[i];
    const y = ambY[i];
    const kind = ambKind[i];
    if (kind === 0) {
      let s = 0;
      while (s < 3) {
        const life = (fx.phase * 0.34 + s * 0.33 + i * 0.17) % 1;
        const sx = x + life * 16 + Math.sin(fx.phase * 1.4 + s) * 3;
        const sy = y - life * 32;
        ctx.globalAlpha = (1 - life) * 0.34;
        ctx.fillStyle = '#d7dde2';
        ctx.beginPath();
        ctx.arc(sx, sy, 3 + life * 6, 0, TAU);
        ctx.fill();
        s += 1;
      }
    } else if (kind === 1 || kind === 6 || kind === 7 || kind === 8) {
      const moteColor = kind === 6 ? '#60a5fa' : kind === 7 ? '#c084fc' : kind === 8 ? '#fbbf24' : '#d6c4a1';
      let m = 0;
      while (m < 4) {
        const life = (fx.phase * 0.42 + m * 0.25 + i * 0.13) % 1;
        const mx = x + Math.sin(fx.phase * 1.8 + m * 1.6) * 8;
        const my = y + 6 - life * 34;
        ctx.globalAlpha = (1 - life) * 0.82;
        ctx.fillStyle = moteColor;
        ctx.beginPath();
        ctx.arc(mx, my, 1.6 + (1 - life) * 1.5, 0, TAU);
        ctx.fill();
        m += 1;
      }
      const cycle = (fx.phase * 1.15 + i * 0.73) % 2;
      const glint = cycle < 0.7 ? Math.sin((cycle / 0.7) * 3.14159265) : 0;
      if (glint > 0.05) {
        const arm = 8.5 * glint;
        ctx.globalAlpha = glint * 0.88;
        ctx.strokeStyle = moteColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - arm, y);
        ctx.lineTo(x + arm, y);
        ctx.moveTo(x, y - arm);
        ctx.lineTo(x, y + arm);
        ctx.stroke();
      }
    } else if (kind === 5) {
      const cycle = (fx.phase * 0.9 + i * 0.73) % 2;
      const glint = cycle < 0.7 ? Math.sin((cycle / 0.7) * 3.14159265) : 0;
      if (glint > 0.05) {
        const arm = 7 * glint;
        ctx.globalAlpha = glint * 0.92;
        ctx.strokeStyle = '#ffe792';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - arm, y);
        ctx.lineTo(x + arm, y);
        ctx.moveTo(x, y - arm);
        ctx.lineTo(x, y + arm);
        ctx.stroke();
        ctx.fillStyle = '#fff9df';
        ctx.beginPath();
        ctx.arc(x, y, 2.2 * glint, 0, TAU);
        ctx.fill();
      }
    } else if (kind === 2) {
      const shimmer = 0.16 + 0.34 * Math.abs(Math.sin(fx.phase * 1.5 + i * 0.9));
      ctx.globalAlpha = shimmer;
      ctx.strokeStyle = '#dff6ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 9, y);
      ctx.lineTo(x + 9, y);
      ctx.stroke();
    } else if (kind === 3) {
      const flicker = 0.5 + 0.5 * Math.sin(fx.phase * 5.2 + i * 1.9);
      ctx.globalAlpha = 0.24 + 0.22 * flicker;
      ctx.fillStyle = '#ff6d2e';
      ctx.beginPath();
      ctx.arc(x, y, 7.5 + flicker * 2, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.55 + 0.35 * flicker;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(x, y - 1, 2.6 + flicker * 0.8, 0, TAU);
      ctx.fill();
    } else if (kind === 4) {
      let b = 0;
      while (b < 2) {
        const ang = fx.phase * 0.48 + b * 2.4;
        const bx = x + Math.cos(ang) * (58 + b * 22);
        const by = y + Math.sin(ang * 1.3) * (16 + b * 8);
        const flap = Math.sin(fx.phase * 6.5 + b * 2.1) * 3.2;
        ctx.globalAlpha = 0.62;
        ctx.strokeStyle = '#1b242c';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(bx - 6, by + flap);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + 6, by + flap);
        ctx.stroke();
        b += 1;
      }
    } else if (kind === 9) {
      let f = 0;
      while (f < 4) {
        const life = (fx.phase * 0.55 + f * 0.25 + i * 0.11) % 1;
        const fxPt = x + Math.sin(fx.phase * 2.1 + f * 1.4) * 10;
        const fyPt = y - life * 14;
        ctx.globalAlpha = (1 - life) * 0.38;
        ctx.fillStyle = '#ebf8ff';
        ctx.beginPath();
        ctx.arc(fxPt, fyPt, 4 + life * 7, 0, TAU);
        ctx.fill();
        f += 1;
      }
    }
    i += 1;
  }
  ctx.globalAlpha = 1;
}

function stepHoofTrail(ctx, dt) {
  if (trailActive) {
    const dx = trailX - lastTrailX;
    const dy = trailY - lastTrailY;
    if (dx * dx + dy * dy >= 100) {
      hoofX[hoofCursor] = trailX + ((hoofCursor & 1) === 0 ? -4 : 4);
      hoofY[hoofCursor] = trailY + 3;
      hoofVx[hoofCursor] = -dx * 0.14;
      hoofVy[hoofCursor] = -6 - (hoofCursor % 3) * 3;
      hoofLife[hoofCursor] = 1;
      hoofCursor = (hoofCursor + 1) % HOOF_POOL;
      lastTrailX = trailX;
      lastTrailY = trailY;
    }
  }
  const color = trailSurface >= 0 ? SURFACE_TINT[trailSurface] : HOOF_TINT[fx.preset >= 0 ? fx.preset : 0];
  let i = 0;
  while (i < HOOF_POOL) {
    const life = hoofLife[i];
    if (life > 0) {
      const nextLife = life - dt * 1.8;
      hoofLife[i] = nextLife > 0 ? nextLife : 0;
      hoofX[i] += hoofVx[i] * dt;
      hoofY[i] += hoofVy[i] * dt;
      if (hoofLife[i] > 0) {
        ctx.globalAlpha = hoofLife[i] * 0.48;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(hoofX[i], hoofY[i], 2.5 + (1 - hoofLife[i]) * 5.5, 0, TAU);
        ctx.fill();
      }
    }
    i += 1;
  }
  ctx.globalAlpha = 1;
}

function stepWeather(dt) {
  const ctx = fx.ctx;
  const preset = fx.preset;
  if (!ctx || preset < 0) return;
  fx.phase += dt;
  const w = fx.width;
  const h = fx.height;
  paintSecondary(ctx, preset);
  paintAmbientHooks(ctx);
  stepHoofTrail(ctx, dt);
  const count = COUNT[preset];
  let i = 0;
  while (i < count) {
    advanceParticle(preset, i, px[i], py[i], fx.phase, dt);
    let x = outX;
    let y = outY;
    if (x > w) x -= w;
    else if (x < 0) x += w;
    if (y > h) y -= h;
    else if (y < 0) y += h;
    px[i] = x;
    py[i] = y;
    paintParticle(ctx, preset, i, x, y);
    i += 1;
  }
  ctx.globalAlpha = 1;
}

const SHROUD_MAX = 512;
const shroudXY = new Float64Array(SHROUD_MAX * 8);
let shroudCount = 0;

const EXPLORED_MAX = 512;
const exploredX = new Float64Array(EXPLORED_MAX);
const exploredY = new Float64Array(EXPLORED_MAX);
let exploredCount = 0;
let exploredRadius = 190;
let shroudWorldId = '';
let shroudSig = '';

let cloudBaseCanvas = null;
let cloudBaseCtx = null;
let cloudBaseSig = '';
let shroudCanvas = null;
let shroudCtx = null;
let fadePuffCanvas = null;

const CLOUD_BASES = [
  'rgba(220, 210, 188, 0.44)',
  'rgba(176, 200, 224, 0.46)',
  'rgba(62, 52, 78, 0.50)',
  'rgba(176, 134, 92, 0.46)',
  'rgba(26, 32, 54, 0.52)',
  'rgba(216, 190, 210, 0.44)',
  'rgba(154, 198, 216, 0.45)',
  'rgba(196, 166, 122, 0.45)',
  'rgba(174, 204, 190, 0.44)',
  'rgba(144, 180, 138, 0.46)',
];

const CLOUD_PALETTES = [
  ['rgba(242, 232, 210, 0.24)', 'rgba(215, 198, 168, 0.20)', 'rgba(250, 244, 226, 0.18)', 'rgba(200, 182, 150, 0.22)'],
  ['rgba(220, 234, 248, 0.26)', 'rgba(168, 192, 218, 0.20)', 'rgba(240, 246, 255, 0.18)', 'rgba(152, 178, 206, 0.22)'],
  ['rgba(92, 78, 110, 0.24)', 'rgba(54, 44, 68, 0.22)', 'rgba(112, 96, 132, 0.18)', 'rgba(48, 38, 60, 0.24)'],
  ['rgba(212, 168, 118, 0.24)', 'rgba(164, 118, 74, 0.22)', 'rgba(230, 188, 138, 0.18)', 'rgba(150, 104, 62, 0.22)'],
  ['rgba(42, 52, 82, 0.24)', 'rgba(20, 26, 44, 0.24)', 'rgba(56, 70, 104, 0.18)', 'rgba(18, 22, 38, 0.26)'],
  ['rgba(240, 216, 230, 0.26)', 'rgba(204, 172, 194, 0.20)', 'rgba(248, 228, 240, 0.18)', 'rgba(192, 158, 182, 0.22)'],
  ['rgba(190, 228, 242, 0.26)', 'rgba(140, 186, 204, 0.20)', 'rgba(216, 240, 250, 0.18)', 'rgba(126, 172, 192, 0.22)'],
  ['rgba(226, 196, 150, 0.24)', 'rgba(180, 146, 102, 0.22)', 'rgba(240, 214, 172, 0.18)', 'rgba(164, 130, 88, 0.22)'],
  ['rgba(204, 230, 218, 0.26)', 'rgba(156, 188, 174, 0.20)', 'rgba(224, 242, 234, 0.18)', 'rgba(142, 174, 160, 0.22)'],
  ['rgba(178, 210, 168, 0.26)', 'rgba(132, 166, 124, 0.20)', 'rgba(198, 226, 190, 0.18)', 'rgba(118, 152, 110, 0.22)'],
];

let sparkX = 0;
let sparkY = 0;
let sparkLife = 0;
let sparkColor = '#fde68a';
let sparkKind = 0;
const RESOURCE_KEYS = ['food', 'wood', 'stone', 'gold'];

export function shroudCovers(visited, x, y) {
  const column = Math.floor(Number(x));
  const row = Math.floor(Number(y));
  if (!Number.isInteger(column) || !Number.isInteger(row)) return true;
  const key = column + ',' + row;
  if (visited instanceof Set) return !visited.has(key);
  if (Array.isArray(visited)) {
    for (let i = 0; i < visited.length; i += 1) {
      if (visited[i] === key) return false;
    }
    return true;
  }
  return true;
}

function bindShroudCanvas() {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  if (!fx.canvas) fx.canvas = document.getElementById('adventure-fx');
  const canvas = fx.canvas;
  if (!canvas) return null;
  if (fx.width < 1 || fx.height < 1) {
    const cssW = (canvas.width || canvas.clientWidth) | 0;
    const cssH = (canvas.height || canvas.clientHeight) | 0;
    if (cssW < 1 || cssH < 1) return null;
    canvas.width = cssW;
    canvas.height = cssH;
    fx.width = cssW;
    fx.height = cssH;
    fx.ctx = canvas.getContext('2d');
  }
  return fx.ctx || null;
}

function canUseOffscreenCanvas() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function hashSeed(text) {
  let h = 2166136261;
  const s = String(text || 'realm');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function ensureFadePuff() {
  if (fadePuffCanvas || !canUseOffscreenCanvas()) return;
  fadePuffCanvas = document.createElement('canvas');
  fadePuffCanvas.width = 96;
  fadePuffCanvas.height = 96;
  const pc = fadePuffCanvas.getContext('2d');
  if (!pc) return;
  const grad = pc.createRadialGradient(48, 48, 4, 48, 48, 48);
  grad.addColorStop(0, 'rgba(245, 240, 230, 0.75)');
  grad.addColorStop(0.55, 'rgba(230, 220, 205, 0.40)');
  grad.addColorStop(1, 'rgba(220, 210, 195, 0)');
  pc.fillStyle = grad;
  pc.fillRect(0, 0, 96, 96);
}

function bakeCloudBase(sw, sh, worldId) {
  ensureFadePuff();
  const sig = `${sw}x${sh}|${worldId}`;
  if (cloudBaseCanvas && cloudBaseSig === sig) return;
  if (!cloudBaseCanvas) {
    cloudBaseCanvas = document.createElement('canvas');
    cloudBaseCtx = cloudBaseCanvas.getContext('2d');
  }
  cloudBaseCanvas.width = sw;
  cloudBaseCanvas.height = sh;
  cloudBaseSig = sig;
  const c = cloudBaseCtx;
  if (!c) return;
  const preset = presetForId(worldId);
  const baseColor = CLOUD_BASES[preset] || CLOUD_BASES[0];
  const colors = CLOUD_PALETTES[preset] || CLOUD_PALETTES[0];
  c.clearRect(0, 0, sw, sh);
  c.fillStyle = baseColor;
  c.fillRect(0, 0, sw, sh);
  let seed = hashSeed(worldId);
  // Multi-octave overlapping wispy horizontal cloud bands (zero polka-dot circles).
  for (let octave = 0; octave < 2; octave += 1) {
    const bandCount = octave === 0 ? 18 : 26;
    for (let i = 0; i < bandCount; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const r1 = seed / 4294967296;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const r2 = seed / 4294967296;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const r3 = seed / 4294967296;
      const cx = r1 * sw;
      const cy = r2 * sh;
      const rx = sw * (octave === 0 ? (0.28 + r3 * 0.22) : (0.14 + r3 * 0.14));
      const ry = sh * (octave === 0 ? (0.09 + r3 * 0.08) : (0.04 + r3 * 0.05));
      const tilt = (r3 - 0.5) * 0.16;
      c.save();
      c.translate(cx, cy);
      c.rotate(tilt);
      c.scale(rx, ry);
      const grad = c.createRadialGradient(0, 0, 0.06, 0, 0, 1);
      grad.addColorStop(0, colors[(i + octave) % colors.length]);
      grad.addColorStop(0.52, colors[(i + octave + 1) % colors.length]);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(0, 0, 1, 0, TAU);
      c.fill();
      c.restore();
    }
  }
}

function bakeCloudShroudOffscreen() {
  if (!canUseOffscreenCanvas() || fx.width < 1 || fx.height < 1) return;
  const sw = Math.max(1, Math.round(fx.width * 0.5));
  const sh = Math.max(1, Math.round(fx.height * 0.5));
  bakeCloudBase(sw, sh, shroudWorldId);
  if (!shroudCanvas) {
    shroudCanvas = document.createElement('canvas');
    shroudCtx = shroudCanvas.getContext('2d');
  }
  shroudCanvas.width = sw;
  shroudCanvas.height = sh;
  const c = shroudCtx;
  if (!c || !cloudBaseCanvas) return;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, sw, sh);
  c.drawImage(cloudBaseCanvas, 0, 0);
  const scaleX = sw / fx.width;
  const scaleY = sh / fx.height;
  c.globalCompositeOperation = 'destination-out';
  if (exploredCount > 0) {
    const r = Math.max(36, exploredRadius * scaleX * 1.15);
    for (let i = 0; i < exploredCount; i += 1) {
      const cx = exploredX[i] * scaleX;
      const cy = exploredY[i] * scaleY;
      const grad = c.createRadialGradient(cx, cy, r * 0.18, cx, cy, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.45, 'rgba(0,0,0,0.95)');
      grad.addColorStop(0.76, 'rgba(0,0,0,0.52)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(cx, cy, r, 0, TAU);
      c.fill();
    }
  } else if (shroudCount === 0) {
    c.clearRect(0, 0, sw, sh);
  }
  c.globalCompositeOperation = 'source-over';
}

function presentVisitedShroud() {
  const ctx = bindShroudCanvas();
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, fx.width, fx.height);
  paintShroud(ctx, 0);
}

export function syncVisitedShroud(polygons, worldId = '', exploredPts = null, radius = 190, reduced = false) {
  const n = polygons ? polygons.length : 0;
  shroudCount = n > SHROUD_MAX ? SHROUD_MAX : n;
  let i = 0;
  while (i < shroudCount) {
    const p = polygons[i];
    const b = i * 8;
    shroudXY[b] = p[0];
    shroudXY[b + 1] = p[1];
    shroudXY[b + 2] = p[2];
    shroudXY[b + 3] = p[3];
    shroudXY[b + 4] = p[4];
    shroudXY[b + 5] = p[5];
    shroudXY[b + 6] = p[6];
    shroudXY[b + 7] = p[7];
    i += 1;
  }
  const sameWorld = shroudWorldId === (worldId || '');
  shroudWorldId = worldId || '';
  exploredRadius = radius > 0 ? radius : 190;
  const prevCount = sameWorld ? exploredCount : 0;
  const exN = exploredPts ? (exploredPts.length >> 1) : 0;
  exploredCount = exN > EXPLORED_MAX ? EXPLORED_MAX : exN;
  i = 0;
  let sigAcc = 0;
  while (i < exploredCount) {
    const nx = exploredPts[i * 2];
    const ny = exploredPts[i * 2 + 1];
    exploredX[i] = nx;
    exploredY[i] = ny;
    sigAcc += (nx * 31 + ny * 17) | 0;
    if (!reduced && sameWorld && i >= prevCount && i - prevCount < FADE_PUFF_MAX) {
      const slot = i - prevCount;
      fadeX[slot] = nx;
      fadeY[slot] = ny;
      fadeR[slot] = exploredRadius * 0.72;
      fadeLife[slot] = 1;
    }
    i += 1;
  }
  if (!sameWorld || reduced) {
    i = 0;
    while (i < FADE_PUFF_MAX) {
      fadeLife[i] = 0;
      i += 1;
    }
  }
  const nextSig = shroudWorldId + '|' + fx.width + 'x' + fx.height + '|' + shroudCount + '|' + exploredCount + '|' + sigAcc;
  if (canUseOffscreenCanvas() && nextSig !== shroudSig) {
    shroudSig = nextSig;
    if (fx.width < 1 || fx.height < 1) bindShroudCanvas();
    bakeCloudShroudOffscreen();
  }
  presentVisitedShroud();
}

export function syncAmbientEffects(xs, ys, kinds, count) {
  const n = count > AMBIENT_MAX ? AMBIENT_MAX : (count | 0);
  ambCount = n > 0 ? n : 0;
  let i = 0;
  while (i < ambCount) {
    ambX[i] = xs[i];
    ambY[i] = ys[i];
    ambKind[i] = kinds[i];
    i += 1;
  }
}

export function setTravelSurface(kind) {
  trailSurface = kind === 'snow' ? 1 : kind === 'water' ? 2 : kind === 'embers' ? 3 : 0;
}

export function setTravelTrail(x, y, active) {
  trailActive = Boolean(active);
  if (trailActive) {
    trailX = x;
    trailY = y;
  } else {
    lastTrailX = -9999;
    lastTrailY = -9999;
  }
}

export function syncRewardSpark(x, y, color = '#fde68a', kind = 0) {
  sparkX = x;
  sparkY = y;
  sparkLife = 1;
  sparkColor = color || '#fde68a';
  sparkKind = kind | 0;
  let i = 0;
  while (i < SPARK_POOL) {
    const ang = (i / SPARK_POOL) * TAU;
    const speed = sparkKind === 1 ? (10 + (i % 3) * 8) : (26 + (i % 3) * 14);
    rsx[i] = x + (sparkKind === 1 ? ((i % 5) - 2) * 5 : 0);
    rsy[i] = y - 16;
    rvx[i] = sparkKind === 1 ? Math.cos(ang) * 8 : Math.cos(ang) * speed;
    rvy[i] = sparkKind === 1 ? (-34 - (i % 4) * 12) : (Math.sin(ang) * speed - 18);
    i += 1;
  }
}

export function increasedResources(before, after) {
  const out = [];
  const from = before && before.resources ? before.resources : {};
  const to = after && after.resources ? after.resources : {};
  for (let i = 0; i < RESOURCE_KEYS.length; i += 1) {
    const key = RESOURCE_KEYS[i];
    if ((to[key] || 0) > (from[key] || 0)) out.push(key);
  }
  return out;
}

export function rewardForAction(type, before, after, payload) {
  const pulse = increasedResources(before, after);
  if (type === 'CLAIM_ADVENTURE_CACHE') {
    const id = payload && payload.id;
    const amount = id ? (after?.resources?.[id] || 0) - (before?.resources?.[id] || 0) : 0;
    const resource = amount > 0 ? id : (pulse[0] || '');
    return {
      marker: true,
      text: amount > 0 ? '+' + amount + ' ' + id : 'Supplies',
      resource,
      pulse,
    };
  }
  if (type === 'OFFER_ADVENTURE_SHRINE_SKILL' || type === 'VISIT_ADVENTURE_SHRINE') {
    return { marker: true, text: 'Skill lesson', resource: pulse[0] || '', pulse };
  }
  if (type === 'CLAIM_ADVENTURE_SHRINE_WISDOM' || type === 'OFFER_ADVENTURE_SHRINE_WISDOM') {
    return { marker: true, text: 'Wisdom', resource: pulse[0] || '', pulse };
  }
  if (type === 'CLAIM_ADVENTURE_SHRINE_KNO') {
    return { marker: true, text: 'Knowledge', resource: pulse[0] || '', pulse };
  }
  if (type === 'CLAIM_ADVENTURE_SHRINE_XP') {
    return { marker: true, text: '+150 XP', resource: pulse[0] || '', pulse };
  }
  if (type === 'CHOOSE_SKILL') {
    return { marker: true, text: (payload && payload.skill) || 'Skill', resource: pulse[0] || '', pulse };
  }
  if (type === 'CLAIM_DWELLING') {
    return { marker: true, text: 'Recruited', resource: '', pulse };
  }
  if (type === 'TRAVEL_REGION') {
    return { marker: true, text: 'Gate open', resource: pulse[0] || '', pulse };
  }
  return null;
}

function traceShroud(ctx) {
  ctx.beginPath();
  let i = 0;
  while (i < shroudCount) {
    const b = i * 8;
    ctx.moveTo(shroudXY[b], shroudXY[b + 1]);
    ctx.lineTo(shroudXY[b + 2], shroudXY[b + 3]);
    ctx.lineTo(shroudXY[b + 4], shroudXY[b + 5]);
    ctx.lineTo(shroudXY[b + 6], shroudXY[b + 7]);
    ctx.closePath();
    i += 1;
  }
}

function paintShroud(ctx, dt) {
  if (shroudCanvas && shroudCount > 0) {
    ctx.globalAlpha = dt > 0 ? (0.93 + 0.07 * Math.sin(fx.phase * 0.42)) : 1;
    ctx.drawImage(shroudCanvas, 0, 0, fx.width, fx.height);
    ctx.globalAlpha = 1;
    const step = dt > 0 ? dt * 2.4 : 0;
    let i = 0;
    while (i < FADE_PUFF_MAX) {
      const life = fadeLife[i];
      if (life > 0) {
        const nextLife = step > 0 ? life - step : life;
        fadeLife[i] = nextLife > 0 ? nextLife : 0;
        if (fadeLife[i] > 0 && fadePuffCanvas) {
          const rad = fadeR[i] * (0.45 + 0.55 * fadeLife[i]);
          ctx.globalAlpha = fadeLife[i] * 0.55;
          ctx.drawImage(fadePuffCanvas, fadeX[i] - rad, fadeY[i] - rad, rad * 2, rad * 2);
        }
      }
      i += 1;
    }
    ctx.globalAlpha = 1;
    return;
  }
  if (shroudCount < 1) return;
  traceShroud(ctx);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#0a121b';
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 0, fx.width, fx.height);
  ctx.restore();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.strokeStyle = '#0a121b';
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 28;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function paintReward(ctx, dt) {
  if (sparkLife <= 0) return;
  const step = dt > 0 ? dt : 0.016;
  sparkLife -= step * 1.25;
  if (sparkLife < 0) sparkLife = 0;
  if (sparkKind === 1) {
    const beamH = 92 * (1.15 - sparkLife * 0.45);
    const beamGrad = typeof ctx.createLinearGradient === 'function'
      ? ctx.createLinearGradient(sparkX, sparkY, sparkX, sparkY - beamH)
      : null;
    if (beamGrad) {
      ctx.save();
      beamGrad.addColorStop(0, sparkColor);
      beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = sparkLife * 0.55;
      ctx.fillStyle = beamGrad;
      ctx.fillRect(sparkX - 14, sparkY - beamH, 28, beamH);
      ctx.restore();
    }
  } else {
    ctx.globalAlpha = sparkLife * 0.6;
    ctx.fillStyle = sparkColor;
    ctx.beginPath();
    ctx.arc(sparkX, sparkY - 16 - (1 - sparkLife) * 18, 4 + sparkLife * 9, 0, TAU);
    ctx.fill();
  }
  let i = 0;
  while (i < SPARK_POOL) {
    rsx[i] += rvx[i] * step;
    rsy[i] += rvy[i] * step;
    if (sparkKind === 0) rvy[i] += 24 * step;
    ctx.globalAlpha = sparkLife;
    ctx.fillStyle = (i & 1) === 0 ? '#fff5d6' : sparkColor;
    ctx.beginPath();
    ctx.arc(rsx[i], rsy[i], 1.6 + sparkLife * 2.4, 0, TAU);
    ctx.fill();
    i += 1;
  }
  ctx.globalAlpha = 1;
}

export function clearAdventureFx() {
  fx.phase = 0;
  fx.preset = -1;
  fx.worldId = '';
  shroudCount = 0;
  exploredCount = 0;
  shroudWorldId = '';
  shroudSig = '';
  cloudBaseSig = '';
  ambCount = 0;
  trailActive = false;
  lastTrailX = -9999;
  lastTrailY = -9999;
  sparkLife = 0;
  let i = 0;
  while (i < HOOF_POOL) {
    hoofLife[i] = 0;
    i += 1;
  }
  i = 0;
  while (i < FADE_PUFF_MAX) {
    fadeLife[i] = 0;
    i += 1;
  }
  if (shroudCtx && shroudCanvas) {
    shroudCtx.setTransform(1, 0, 0, 1, 0, 0);
    shroudCtx.clearRect(0, 0, shroudCanvas.width, shroudCanvas.height);
  }
  if (!fx.canvas && typeof document !== 'undefined' && document.getElementById) {
    fx.canvas = document.getElementById('adventure-fx');
  }
  const ctx = fx.ctx || (fx.canvas && typeof fx.canvas.getContext === 'function' ? fx.canvas.getContext('2d') : null);
  if (ctx && fx.canvas) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fx.width || fx.canvas.width || 0, fx.height || fx.canvas.height || 0);
  }
}

export function hideAdventureFx() {
  clearAdventureFx();
  if (!fx.canvas && typeof document !== 'undefined' && document.getElementById) {
    fx.canvas = document.getElementById('adventure-fx');
  }
  if (fx.canvas) {
    fx.canvas.hidden = true;
  }
}

export function render(dt) {
  if (!fx.canvas) fx.canvas = document.getElementById('adventure-fx');
  const canvas = fx.canvas;
  if (!canvas) return;
  if (fx.width < 1 || fx.height < 1) {
    const cssW = (canvas.width || canvas.clientWidth) | 0;
    const cssH = (canvas.height || canvas.clientHeight) | 0;
    if (cssW < 1 || cssH < 1) return;
    canvas.width = cssW;
    canvas.height = cssH;
    fx.width = cssW;
    fx.height = cssH;
    fx.ctx = canvas.getContext('2d');
  }
  const ctx = fx.ctx;
  if (!ctx) return;
  bindRealm(readRealm());
  ctx.clearRect(0, 0, fx.width, fx.height);
  paintShroud(ctx, dt);
  stepWeather(dt);
  paintReward(ctx, dt);
}
