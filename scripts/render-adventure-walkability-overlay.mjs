import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import worlds from '../src/data/adventure-worlds.json' with { type: 'json' };

const ROOT = process.cwd();
const OVERLAY_DIR = path.resolve(ROOT, 'qa', 'adventure-realism-icons-20261209', 'overlays');

async function loadPlaywrightChromium() {
  try {
    const pw = await import('playwright');
    if (pw?.chromium) return pw.chromium;
  } catch { /* fall through */ }
  const cachedPath = path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules', 'playwright', 'index.mjs');
  if (fs.existsSync(cachedPath)) {
    const pw = await import(pathToFileURL(cachedPath).href);
    if (pw?.chromium) return pw.chromium;
  }
  throw new Error('Playwright chromium module could not be resolved');
}

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  return candidates.find(candidate => fs.existsSync(candidate));
}

function generateWorldOverlaySvg(world) {
  const geo = world.geometry;
  const [srcW, srcH] = geo.sourceSize || [1672, 940];
  const cols = geo.cols || 16;
  const rows = geo.rows || 10;
  const [a, , , d, e = 0, f = 0] = geo.worldToSource || [104.5, 0, 0, 94, 0, 0];
  const cellW = a;
  const cellH = d;

  // Read source map image as base64 data URI
  const imgPath = path.resolve(ROOT, geo.sourceFile);
  let imgDataUri = '';
  if (fs.existsSync(imgPath)) {
    const imgBuf = fs.readFileSync(imgPath);
    imgDataUri = `data:image/png;base64,${imgBuf.toString('base64')}`;
  }

  // Sets for quick lookup
  const waterSet = new Set((geo.terrainMasks?.water || []).map(p => `${p[0]},${p[1]}`));
  const cliffSet = new Set((geo.terrainMasks?.cliffs || geo.terrainMasks?.cliff || []).map(p => `${p[0]},${p[1]}`));
  const lavaSet = new Set((geo.terrainMasks?.lava || []).map(p => `${p[0]},${p[1]}`));
  const bogSet = new Set((geo.terrainMasks?.bog || []).map(p => `${p[0]},${p[1]}`));
  const obstacleSet = new Set((geo.terrainMasks?.obstacles || geo.obstacles || []).map(p => `${p[0]},${p[1]}`));

  // Road cells
  const roadSet = new Set();
  if (Array.isArray(geo.roads)) {
    for (const road of geo.roads) {
      if (Array.isArray(road)) {
        for (const pt of road) roadSet.add(`${pt[0]},${pt[1]}`);
      }
    }
  }

  // Bridge cells
  const bridgeMap = new Map();
  if (Array.isArray(geo.bridges)) {
    for (const bridge of geo.bridges) {
      if (Array.isArray(bridge.cells)) {
        for (const pt of bridge.cells) bridgeMap.set(`${pt[0]},${pt[1]}`, bridge.id || 'bridge');
      }
    }
  }

  // Sites map
  const siteCells = new Map();
  if (Array.isArray(geo.sites)) {
    for (const site of geo.sites) {
      const [sx, sy, sw, sh] = site.rect;
      for (let x = sx; x < sx + sw; x++) {
        for (let y = sy; y < sy + sh; y++) {
          siteCells.set(`${x},${y}`, site);
        }
      }
    }
  }

  let svgElements = [];

  // 1. Grid Cells and Overlays
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const key = `${c},${r}`;
      const px = c * cellW + e;
      const py = r * cellH + f;

      let fill = 'none';
      let stroke = 'rgba(255, 255, 255, 0.22)';
      let strokeWidth = '1';
      let tag = '';
      let tagColor = '#fff';

      if (bridgeMap.has(key)) {
        fill = 'rgba(156, 39, 176, 0.65)'; // Purple bridge
        stroke = 'rgba(123, 31, 162, 0.9)';
        tag = 'BRIDGE';
        tagColor = '#e1bee7';
      } else if (waterSet.has(key)) {
        fill = 'rgba(30, 136, 229, 0.55)'; // Blue
        stroke = 'rgba(21, 101, 192, 0.8)';
        tag = 'WATER';
        tagColor = '#90caf9';
      } else if (cliffSet.has(key)) {
        fill = 'rgba(229, 57, 53, 0.55)'; // Red
        stroke = 'rgba(198, 40, 40, 0.8)';
        tag = 'CLIFF';
        tagColor = '#ef9a9a';
      } else if (lavaSet.has(key)) {
        fill = 'rgba(244, 81, 30, 0.6)'; // Orange
        stroke = 'rgba(216, 67, 21, 0.8)';
        tag = 'LAVA';
        tagColor = '#ffab91';
      } else if (bogSet.has(key)) {
        fill = 'rgba(67, 160, 71, 0.55)'; // Murky Green
        stroke = 'rgba(46, 125, 50, 0.8)';
        tag = 'BOG';
        tagColor = '#a5d6a7';
      } else if (obstacleSet.has(key)) {
        fill = 'rgba(142, 36, 170, 0.55)'; // Purple obstacle
        stroke = 'rgba(106, 27, 154, 0.8)';
        tag = 'OBSTACLE';
        tagColor = '#ce93d8';
      } else if (roadSet.has(key)) {
        fill = 'rgba(253, 216, 53, 0.4)'; // Gold
        stroke = 'rgba(251, 192, 45, 0.7)';
        tag = 'ROAD';
        tagColor = '#fff59d';
      }

      svgElements.push(`
        <rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${cellW.toFixed(1)}" height="${cellH.toFixed(1)}"
              fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" />
        <text x="${(px + 4).toFixed(1)}" y="${(py + 14).toFixed(1)}" font-family="monospace, sans-serif" font-size="10" font-weight="bold" fill="rgba(255,255,255,0.75)" filter="drop-shadow(0 1px 2px #000)">[${c},${r}]</text>
        ${tag ? `<text x="${(px + cellW / 2).toFixed(1)}" y="${(py + cellH / 2 + 4).toFixed(1)}" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="${tagColor}" filter="drop-shadow(0 1px 3px #000)">${tag}</text>` : ''}
      `);
    }
  }

  // 2. Road paths (draw connecting golden centerlines)
  if (Array.isArray(geo.roads)) {
    for (const road of geo.roads) {
      if (Array.isArray(road) && road.length > 1) {
        const points = road.map(([c, r]) => `${(c * cellW + e + cellW / 2).toFixed(1)},${(r * cellH + f + cellH / 2).toFixed(1)}`).join(' ');
        svgElements.push(`
          <polyline points="${points}" fill="none" stroke="#ffd54f" stroke-width="3" stroke-dasharray="6,4" opacity="0.85" filter="drop-shadow(0 1px 2px #000)" />
        `);
      }
    }
  }

  // 3. Sites outlines and labels
  if (Array.isArray(geo.sites)) {
    for (const site of geo.sites) {
      const [sx, sy, sw, sh] = site.rect;
      const spx = sx * cellW + e;
      const spy = sy * cellH + f;
      const spw = sw * cellW;
      const sph = sh * cellH;
      const [ax, ay] = site.approach || [sx, sy];
      const apx = ax * cellW + e + cellW / 2;
      const apy = ay * cellH + f + cellH / 2;

      svgElements.push(`
        <rect x="${spx.toFixed(1)}" y="${spy.toFixed(1)}" width="${spw.toFixed(1)}" height="${sph.toFixed(1)}"
              fill="rgba(0, 229, 255, 0.28)" stroke="#00e5ff" stroke-width="2.5" stroke-dasharray="4,2" />
        <rect x="${spx.toFixed(1)}" y="${spy.toFixed(1)}" width="${spw.toFixed(1)}" height="18" fill="rgba(0, 0, 0, 0.7)" />
        <text x="${(spx + 4).toFixed(1)}" y="${(spy + 13).toFixed(1)}" font-family="sans-serif" font-size="11" font-weight="bold" fill="#00e5ff">${site.id}</text>
        <circle cx="${apx.toFixed(1)}" cy="${apy.toFixed(1)}" r="6" fill="#00e676" stroke="#000" stroke-width="1.5" />
        <line x1="${apx.toFixed(1)}" y1="${apy.toFixed(1)}" x2="${(spx + spw/2).toFixed(1)}" y2="${(spy + sph/2).toFixed(1)}" stroke="#00e676" stroke-width="2" stroke-dasharray="3,3" />
      `);
    }
  }

  // 4. Exits
  if (Array.isArray(geo.exits)) {
    for (const exit of geo.exits) {
      const [ex, ey] = exit.cell || [exit.x, exit.y];
      const epx = ex * cellW + e + cellW / 2;
      const epy = ey * cellH + f + cellH / 2;
      svgElements.push(`
        <circle cx="${epx.toFixed(1)}" cy="${epy.toFixed(1)}" r="14" fill="rgba(76, 175, 80, 0.5)" stroke="#66bb6a" stroke-width="2.5" />
        <text x="${epx.toFixed(1)}" y="${(epy + 4).toFixed(1)}" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="bold" fill="#ffffff" filter="drop-shadow(0 1px 2px #000)">EXIT</text>
      `);
    }
  }

  // 5. Header / Legend Card
  const totalCells = cols * rows;
  const blockedCount = (geo.blocked || []).length;
  const waterCount = (geo.terrainMasks?.water || []).length;
  const cliffCount = (geo.terrainMasks?.cliffs || geo.terrainMasks?.cliff || []).length;
  const lavaCount = (geo.terrainMasks?.lava || []).length;
  const bogCount = (geo.terrainMasks?.bog || []).length;
  const obsCount = (geo.terrainMasks?.obstacles || geo.obstacles || []).length;

  const legendSvg = `
    <g transform="translate(16, 14)">
      <rect x="0" y="0" width="700" height="68" rx="8" fill="rgba(10, 14, 22, 0.88)" stroke="rgba(255, 215, 0, 0.5)" stroke-width="1.5" filter="drop-shadow(0 4px 12px rgba(0,0,0,0.8))" />
      <text x="14" y="24" font-family="Cinzel, serif, Georgia" font-size="16" font-weight="bold" fill="#ffd700">${world.title} (${world.id}) — Realm: ${world.realm}</text>
      <text x="14" y="42" font-family="sans-serif" font-size="11" fill="#e0e0e0">Biome: ${world.biome} · Grid: ${cols}×${rows} (${totalCells} cells) · Blocked: ${blockedCount} (${((blockedCount/totalCells)*100).toFixed(1)}%)</text>
      <g transform="translate(14, 48)">
        <rect x="0" y="0" width="12" height="12" fill="rgba(30, 136, 229, 0.7)" stroke="#1565c0" />
        <text x="16" y="10" font-family="sans-serif" font-size="10" fill="#fff">Water (${waterCount})</text>

        <rect x="90" y="0" width="12" height="12" fill="rgba(229, 57, 53, 0.7)" stroke="#c62828" />
        <text x="106" y="10" font-family="sans-serif" font-size="10" fill="#fff">Cliffs (${cliffCount})</text>

        ${lavaCount ? `
        <rect x="180" y="0" width="12" height="12" fill="rgba(244, 81, 30, 0.7)" stroke="#d84315" />
        <text x="196" y="10" font-family="sans-serif" font-size="10" fill="#fff">Lava (${lavaCount})</text>
        ` : ''}

        ${bogCount ? `
        <rect x="260" y="0" width="12" height="12" fill="rgba(67, 160, 71, 0.7)" stroke="#2e7d32" />
        <text x="276" y="10" font-family="sans-serif" font-size="10" fill="#fff">Bog (${bogCount})</text>
        ` : ''}

        ${obsCount ? `
        <rect x="340" y="0" width="12" height="12" fill="rgba(142, 36, 170, 0.7)" stroke="#6a1b9a" />
        <text x="356" y="10" font-family="sans-serif" font-size="10" fill="#fff">Obstacle (${obsCount})</text>
        ` : ''}

        <rect x="440" y="0" width="12" height="12" fill="rgba(253, 216, 53, 0.6)" stroke="#fbc02d" />
        <text x="456" y="10" font-family="sans-serif" font-size="10" fill="#fff">Road</text>

        <rect x="510" y="0" width="12" height="12" fill="rgba(156, 39, 176, 0.8)" stroke="#7b1fa2" />
        <text x="526" y="10" font-family="sans-serif" font-size="10" fill="#fff">Bridge</text>

        <rect x="580" y="0" width="12" height="12" fill="rgba(0, 229, 255, 0.4)" stroke="#00e5ff" />
        <text x="596" y="10" font-family="sans-serif" font-size="10" fill="#fff">Site</text>
      </g>
    </g>
  `;

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${srcW} ${srcH}" width="${srcW}" height="${srcH}">
      <defs>
        <style>
          text { user-select: none; }
        </style>
      </defs>
      ${imgDataUri ? `<image href="${imgDataUri}" x="0" y="0" width="${srcW}" height="${srcH}" />` : `<rect width="${srcW}" height="${srcH}" fill="#1a1c23" />`}
      ${svgElements.join('\n')}
      ${legendSvg}
    </svg>
  `;
}

async function main() {
  fs.mkdirSync(OVERLAY_DIR, { recursive: true });
  console.log(`Generating visual walkability overlays in: ${OVERLAY_DIR}`);

  const chromePath = findChromeExecutable();
  const chromium = await loadPlaywrightChromium();
  const browser = await chromium.launch({
    headless: true,
    ...(chromePath ? { executablePath: chromePath } : {}),
  });

  const page = await browser.newPage();

  for (const world of worlds) {
    const svg = generateWorldOverlaySvg(world);
    const svgPath = path.join(OVERLAY_DIR, `${world.id}-grid-overlay.svg`);
    fs.writeFileSync(svgPath, svg, 'utf8');

    const [srcW, srcH] = world.geometry?.sourceSize || [1672, 940];
    await page.setViewportSize({ width: srcW, height: srcH });
    await page.setContent(`<!DOCTYPE html><html><body style="margin:0;padding:0;background:#000;">${svg}</body></html>`);
    
    const pngPath = path.join(OVERLAY_DIR, `${world.id}-grid-overlay.png`);
    await page.screenshot({ path: pngPath, type: 'png' });
    console.log(`  ✓ Rendered ${world.id}-grid-overlay.png (${srcW}x${srcH})`);
  }

  await browser.close();
  console.log(`All 12 walkability overlays rendered successfully!`);
}

main().catch(err => {
  console.error('Error rendering walkability overlays:', err);
  process.exit(1);
});
