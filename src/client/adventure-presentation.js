// Adventure map object sizing, labels, shadows, and motion.
// The painter in main.js consumes these results. Node tests call the same functions.

import atlas from '../data/actor-atlas.json' with { type: 'json' };

export const ADVENTURE_SOURCE = [1672, 940];
export const ADVENTURE_REFERENCE_VIEW = [1280, 720];
export const HERO_DISPLAY_HEIGHT = 66;
export const MOUNT_BODY_HEIGHT = 887;

export const SIZE_LADDER = {
  hero: [60, 72],
  enemy: [48, 60],
  wyvern: [60, 70],
  resource: [34, 44],
  pickup: [28, 34],
  shrine: [56, 76],
  site: [70, 100],
  exit: [72, 92],
  settlement: [100, 140],
  town: [130, 170],
  state: [28, 44],
};

export const DISPLAY_HEIGHT = {
  hero: HERO_DISPLAY_HEIGHT,
  resource: 40,
  pickup: 32,
  enemy: 54,
  wyvern: 66,
  shrine: 66,
  site: 86,
  exit: 82,
  settlement: 120,
  town: 150,
  bridge: 86,
  dragon: 86,
  state: 32,
};

export const CREATURE_ASSET = {
  wolf: 'E01-wolf',
  bandit: 'E02-bandit',
  bear: 'E03-bear',
  harpy: 'E04-harpy',
  golem: 'E05-golem',
  griffin: 'E06-griffin',
  wyvern: 'E07-wyvern',
  drone: 'E08-drone',
  'swarms-fairy': 'E04-harpy',
  'swarms-insects': 'E04-harpy',
  'shore-scuttler': 'E05-golem',
  rogue: 'E02-bandit',
  pirate: 'E02-bandit',
  goblin: 'E02-bandit',
  'wild-boar': 'E03-bear',
  'frost-hound': 'E01-wolf',
  scorpion: 'E05-golem',
  lizardman: 'E02-bandit',
  minotaur: 'E03-bear',
  treant: 'E05-golem',
  naga: 'E04-harpy',
  yeti: 'E03-bear',
  'badlands-orc': 'E02-bandit',
  hydra: 'E07-wyvern',
  'sea-giant': 'E05-golem',
  'pegasus-knight': 'E06-griffin',
  unicorn: 'E06-griffin',
  basilisk: 'E07-wyvern',
  'frost-giant': 'E05-golem',
  'fire-behemoth': 'E05-golem',
  'dragon-red': 'E09-apex-dragon',
  'dragon-frost': 'E09-apex-dragon',
  'dragon-emerald': 'E09-apex-dragon',
  'dragon-earth': 'E09-apex-dragon',
  'dragon-sea': 'E09-apex-dragon',
  'dragon-swamp': 'E09-apex-dragon',
};

export const SHRINE_ASSET = {
  grasslands: 'H01-grasslands-skill',
  tundra: 'H02-tundra-spell',
  'haunted-marsh': 'H03-haunted-marsh-kno',
  'desert-volcano': 'H04-desert-volcano-xp',
  underworld: 'H05-underworld-spell',
  feywild: 'H06-feywild-skill',
  archipelago: 'H07-archipelago-kno',
  'mesa-savanna': 'H08-mesa-savanna-xp',
  'astral-peaks': 'H09-astral-peaks-spell',
  'blood-moon': 'H10-blood-moon-kno',
  'jade-karst': 'H11-jade-karst-skill',
  'sunken-jungle': 'H12-sunken-jungle-spell',
};

export const EXIT_ASSET = {
  grasslands: 'X01-temperate',
  'mesa-savanna': 'X01-temperate',
  'jade-karst': 'X01-temperate',
  tundra: 'X02-frozen',
  'astral-peaks': 'X02-frozen',
  underworld: 'X03-cavern',
  'blood-moon': 'X03-cavern',
  feywild: 'X04-overgrown',
  'haunted-marsh': 'X04-overgrown',
  'sunken-jungle': 'X04-overgrown',
  'desert-volcano': 'X05-sunstone',
  archipelago: 'X05-sunstone',
};

export const SITE_ASSET = {
  mill: 'S01-mill',
  'outpost-fort': 'S06-hostile-fort',
  dwelling: 'S03-dwelling',
  ruin: 'S04-ruin',
  town: 'S05-town',
  'hostile-fort': 'S06-hostile-fort',
  bridge: 'S07-bridge',
  'mage-tower': 'S08-mage-tower',
  watchtower: 'S09-watchtower',
};

const RESOURCE_ASSET = {
  food: 'R01-food',
  wood: 'R02-wood',
  stone: 'R03-stone',
  gold: 'R04-gold',
  'provisions-cache': 'R01-food',
  'timber-cache': 'R02-wood',
  'ore-cache': 'R03-stone',
  'gold-cache': 'R04-gold',
  'crystal-cache': 'R05-crystal',
};

let manifestRows = [];

export function bindAdventureManifest(rows) {
  manifestRows = Array.isArray(rows) ? rows : [];
}

export function readyAdventureAsset(id) {
  return manifestRows.find(row => row && row.id === id && row.status === 'READY' && row.matteCheck === 'PASS' && row.file) || null;
}

export function adventureReferenceScale(source = ADVENTURE_SOURCE, view = ADVENTURE_REFERENCE_VIEW) {
  return Math.max(view[0] / source[0], view[1] / source[1]);
}

export function displayedCssHeight(displayHeightAt1280, viewportWidth, viewportHeight, source = ADVENTURE_SOURCE) {
  const scale = Math.max(viewportWidth / source[0], viewportHeight / source[1]);
  return displayHeightAt1280 * (scale / adventureReferenceScale(source));
}

export function spriteWorldHeight(displayHeightAt1280, source = ADVENTURE_SOURCE) {
  return displayHeightAt1280 / adventureReferenceScale(source);
}

export function spriteWorldSize(row, source = ADVENTURE_SOURCE) {
  const height = spriteWorldHeight(row?.displayHeightAt1280 || DISPLAY_HEIGHT.resource, source);
  const aspect = row?.width > 0 && row?.height > 0 ? row.width / row.height : 0.85;
  return { width: height * aspect, height };
}

function actorExtent(classId) {
  const spec = atlas.classes[classId] || atlas.classes.knight;
  const torsoH = spec.parts.torso[3];
  const headH = spec.parts.head[3];
  const headTop = -torsoH * 0.9 - headH * spec.pivots.head[1];
  const hipY = -torsoH * (1 - spec.pivots.torso[1]);
  const drop = ['thigh', 'shin', 'foot'].reduce((sum, name) => sum + spec.parts[name][3] * (1 - spec.pivots[name][1]), 0);
  const footBottom = hipY + drop;
  return { top: headTop, bottom: footBottom, height: footBottom - headTop };
}

// Straight standing extent of the painted figure, in the same local units drawActor uses.
// Mounted height runs from the hoof line through the rider's head, not the horse body alone.
export function heroLocalHeight(pose, classId = 'knight') {
  const actor = actorExtent(classId);
  if (pose !== 'mounted') return actor.height;
  const mount = atlas.mounts.horse;
  const bodyH = mount.body[3];
  const riderScale = mount.riderScale || 0.22;
  const riderTop = -bodyH * mount.saddle[1] + actor.top * riderScale;
  return -riderTop;
}

// SVG scale that makes the full figure HERO_DISPLAY_HEIGHT CSS pixels after the camera scale.
export function heroFigureScale(localHeight, cssPerWorld, source = ADVENTURE_SOURCE) {
  const units = localHeight > 0 ? localHeight : 1;
  const css = cssPerWorld > 0 ? cssPerWorld : 1;
  return spriteWorldHeight(HERO_DISPLAY_HEIGHT, source) / units / css * adventureReferenceScale(source);
}

export function heroFigureCssHeight(localHeight, cssPerWorld, source = ADVENTURE_SOURCE) {
  const css = cssPerWorld > 0 ? cssPerWorld : 1;
  return localHeight * heroFigureScale(localHeight, css, source) * css;
}

export function mountedHeroSvgScale(cssPerWorld, source = ADVENTURE_SOURCE, classId = 'knight') {
  return heroFigureScale(heroLocalHeight('mounted', classId), cssPerWorld, source);
}

// Site marks the Adventure map painter appends for one landmark.
// One contact shadow and the sprite. No filled approach disc and no pill badge.
export function paintAdventureSites(group, element, { feet, siteId, shadow, sprite }) {
  if (!group || !element || !feet) return;
  if (shadow) {
    appendFeatheredContactShadow(group, element, shadow, {
      cx: feet[0] + shadow.dx,
      cy: feet[1] + shadow.dy,
      id: siteId,
    });
  }
  if (sprite?.href) {
    const image = {
      href: sprite.href,
      x: sprite.x,
      y: sprite.y,
      width: sprite.width,
      height: sprite.height,
      'pointer-events': 'none',
      'data-functional-site-object': siteId,
    };
    if (sprite.biome) image['data-biome-tint'] = sprite.biome;
    if (sprite.grounded) image['data-grounded'] = '1';
    group.append(element('image', image));
  }
}

function transformMatrix(value) {
  let matrix = [1, 0, 0, 1, 0, 0];
  if (!value) return matrix;
  const pattern = /(translate|scale|rotate)\(([^)]*)\)/g;
  let match = pattern.exec(value);
  while (match) {
    const numbers = match[2].split(/[\s,]+/).filter(Boolean).map(Number);
    let next = [1, 0, 0, 1, 0, 0];
    if (match[1] === 'translate') next = [1, 0, 0, 1, numbers[0] || 0, numbers[1] || 0];
    else if (match[1] === 'scale') {
      const sx = numbers[0] || 1;
      next = [sx, 0, 0, numbers.length > 1 ? numbers[1] : sx, 0, 0];
    } else if (match[1] === 'rotate') {
      const radians = (numbers[0] || 0) * Math.PI / 180;
      const cos = Math.cos(radians);
      const sin = Math.sin(radians);
      next = [cos, sin, -sin, cos, 0, 0];
    }
    matrix = [
      matrix[0] * next[0] + matrix[2] * next[1],
      matrix[1] * next[0] + matrix[3] * next[1],
      matrix[0] * next[2] + matrix[2] * next[3],
      matrix[1] * next[2] + matrix[3] * next[3],
      matrix[0] * next[4] + matrix[2] * next[5] + matrix[4],
      matrix[1] * next[4] + matrix[3] * next[5] + matrix[5],
    ];
    match = pattern.exec(value);
  }
  return matrix;
}

function mapPoint(matrix, x, y) {
  return [matrix[0] * x + matrix[2] * y + matrix[4], matrix[1] * x + matrix[3] * y + matrix[5]];
}

function includePoint(bounds, x, y) {
  bounds.minX = Math.min(bounds.minX, x);
  bounds.minY = Math.min(bounds.minY, y);
  bounds.maxX = Math.max(bounds.maxX, x);
  bounds.maxY = Math.max(bounds.maxY, y);
  bounds.any = true;
}

function includeRect(bounds, matrix, x, y, width, height) {
  for (const point of [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]) {
    const mapped = mapPoint(matrix, point[0], point[1]);
    includePoint(bounds, mapped[0], mapped[1]);
  }
}

// Visible extent of a shipped drawActor/drawMount tree. Nested SVG viewports
// contribute their own box, so a horse-body crop cannot hide or replace the rider.
export function paintedFigureExtent(node) {
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, any: false };
  const visit = (current, matrix) => {
    if (!current) return;
    const local = transformMatrix(current.getAttribute?.('transform'));
    const next = [
      matrix[0] * local[0] + matrix[2] * local[1],
      matrix[1] * local[0] + matrix[3] * local[1],
      matrix[0] * local[2] + matrix[2] * local[3],
      matrix[1] * local[2] + matrix[3] * local[3],
      matrix[0] * local[4] + matrix[2] * local[5] + matrix[4],
      matrix[1] * local[4] + matrix[3] * local[5] + matrix[5],
    ];
    if (current.name === 'svg' && current.getAttribute('viewBox')) {
      includeRect(bounds, next, Number(current.getAttribute('x')) || 0, Number(current.getAttribute('y')) || 0, Number(current.getAttribute('width')) || 0, Number(current.getAttribute('height')) || 0);
      return;
    }
    if (current.name === 'image') {
      includeRect(bounds, next, Number(current.getAttribute('x')) || 0, Number(current.getAttribute('y')) || 0, Number(current.getAttribute('width')) || 0, Number(current.getAttribute('height')) || 0);
    } else if (current.name === 'ellipse') {
      const cx = Number(current.getAttribute('cx')) || 0;
      const cy = Number(current.getAttribute('cy')) || 0;
      const rx = Number(current.getAttribute('rx')) || 0;
      const ry = Number(current.getAttribute('ry')) || 0;
      includeRect(bounds, next, cx - rx, cy - ry, rx * 2, ry * 2);
    }
    for (const child of current.childNodes || []) visit(child, next);
  };
  visit(node, [1, 0, 0, 1, 0, 0]);
  return {
    top: bounds.any ? bounds.minY : 0,
    bottom: bounds.any ? bounds.maxY : 0,
    height: bounds.any ? bounds.maxY - bounds.minY : 0,
  };
}

export function heroCssHeight(viewportWidth, viewportHeight, source = ADVENTURE_SOURCE) {
  return displayedCssHeight(HERO_DISPLAY_HEIGHT, viewportWidth, viewportHeight, source);
}

export function categoryBand(category, creature = null) {
  if (category === 'enemy' && creature === 'wyvern') return SIZE_LADDER.wyvern;
  return SIZE_LADDER[category] || SIZE_LADDER.site;
}

export function heightInBand(height, category, creature = null) {
  const [min, max] = categoryBand(category, creature);
  return height >= min && height <= max;
}

export function markerDecoration() {
  return { discs: 0, pills: 0, contactShadow: true };
}

export function contactShadowGradientId(shadowId = 'shadow') {
  const token = String(shadowId ?? 'shadow').replace(/[^A-Za-z0-9_-]/g, '-') || 'shadow';
  return token.startsWith('adventure-contact-') ? token : `adventure-contact-${token}`;
}

export function contactShadowAttrs(spriteWidth, shadowId = 'shadow') {
  const width = spriteWidth > 0 ? spriteWidth : 1;
  const gradientId = contactShadowGradientId(shadowId);
  return {
    rx: width * 0.3,
    ry: width * 0.09,
    dx: width * 0.06,
    dy: width * 0.04,
    fill: `url(#${gradientId})`,
    gradientId,
  };
}

// Feathered contact shadow: one ellipse, filled by a radial gradient that fades to clear.
export function appendFeatheredContactShadow(group, element, shadow, { cx, cy, id }) {
  if (!group || !element || !shadow || !id) return;
  const gradientId = shadow.gradientId || contactShadowGradientId(id);
  const fill = typeof shadow.fill === 'string' && shadow.fill.startsWith('url(') ? shadow.fill : `url(#${gradientId})`;
  const gradient = element('radialGradient', {
    id: gradientId,
    cx: '50%',
    cy: '50%',
    r: '50%',
    'data-feathered-shadow': id,
  });
  gradient.append(
    element('stop', { offset: '0%', 'stop-color': '#000000', 'stop-opacity': '0.34' }),
    element('stop', { offset: '58%', 'stop-color': '#000000', 'stop-opacity': '0.12' }),
    element('stop', { offset: '100%', 'stop-color': '#000000', 'stop-opacity': '0' }),
  );
  group.append(gradient);
  group.append(element('ellipse', {
    cx,
    cy,
    rx: shadow.rx,
    ry: shadow.ry,
    fill,
    'pointer-events': 'none',
    'data-contact-shadow': id,
  }));
}

// Upper rows read farther away. The ladder and heroCssHeight stay the reference sizes.
export function rowDepthScale(row, rowCount = 10) {
  const span = Math.max(1, (Number(rowCount) || 10) - 1);
  const t = Math.min(1, Math.max(0, (Number(row) || 0) / span));
  return 0.9 + 0.18 * t;
}

export const BIOME_SPRITE_TINT = {
  plains: 'brightness(1.02) contrast(1.03) saturate(0.96)',
  snow: 'brightness(1.06) contrast(1.04) saturate(0.88)',
  forest: 'brightness(0.98) contrast(1.04) saturate(0.95) sepia(0.06)',
  desert: 'brightness(1.04) contrast(1.05) saturate(0.94) sepia(0.08)',
  swamp: 'brightness(0.95) contrast(1.03) saturate(0.89) sepia(0.07)',
  coastal: 'brightness(1.03) contrast(1.02) saturate(0.92)',
  ruins: 'brightness(0.96) contrast(1.06) saturate(0.9)',
  waste: 'brightness(0.94) contrast(1.07) saturate(0.91) sepia(0.05)',
};

export function biomeSpriteTint(biome) {
  return BIOME_SPRITE_TINT[biome] || BIOME_SPRITE_TINT.plains;
}

export function hitRectangle(spriteWidth, spriteHeight, cssPerWorld) {
  const scale = cssPerWorld > 0 ? cssPerWorld : 1;
  const minWorld = 44 / scale;
  return {
    width: Math.max(spriteWidth, minWorld),
    height: Math.max(spriteHeight, minWorld),
    minCss: 44,
  };
}

const WORLD_BIOME_MAP = {
  grasslands: 'plains',
  'mesa-savanna': 'plains',
  tundra: 'snow',
  'astral-peaks': 'snow',
  feywild: 'forest',
  'jade-karst': 'forest',
  'desert-volcano': 'desert',
  'haunted-marsh': 'swamp',
  'sunken-jungle': 'swamp',
  archipelago: 'coastal',
  underworld: 'ruins',
  'blood-moon': 'waste',
};

const BIOME_MOUNT_MAP = {
  plains: 'mount-warhorse',
  hills: 'mount-warhorse',
  ruins: 'mount-warhorse',
  waste: 'mount-warhorse',
  desert: 'mount-camel',
  sand: 'mount-camel',
  snow: 'mount-stag',
  tundra: 'mount-stag',
  forest: 'mount-stag',
  feywild: 'mount-stag',
  swamp: 'mount-swamp-beast',
  marsh: 'mount-swamp-beast',
  bog: 'mount-swamp-beast',
  jungle: 'mount-swamp-beast',
  water: 'mount-sea-steed',
  coastal: 'mount-sea-steed',
  archipelago: 'mount-sea-steed',
};

export function biomeForAdventureWorld(worldOrId) {
  const id = typeof worldOrId === 'string' ? worldOrId : worldOrId?.id;
  if (id && WORLD_BIOME_MAP[id]) return WORLD_BIOME_MAP[id];
  const raw = String(
    (typeof worldOrId === 'object' && worldOrId !== null
      ? (worldOrId.geometry?.defaultTerrain || worldOrId.defaultTerrain || worldOrId.biome || worldOrId.id)
      : worldOrId) || ''
  ).toLowerCase();
  if (/archipelago|island|coast|reef|ocean|sea|water/.test(raw)) return 'coastal';
  if (/desert|dune|sand|volcan/.test(raw)) return 'desert';
  if (/marsh|swamp|bog|mire|jungle/.test(raw)) return 'swamp';
  if (/snow|tundra|frost|ice|alpine|astral/.test(raw)) return 'snow';
  if (/forest|fey|karst|wood|grove/.test(raw)) return 'forest';
  return 'plains';
}

export function mountForBiome(biome) {
  const token = String(biome || '').trim().toLowerCase();
  if (!token) return 'mount-warhorse';
  if (BIOME_MOUNT_MAP[token]) return BIOME_MOUNT_MAP[token];
  if (WORLD_BIOME_MAP[token]) return BIOME_MOUNT_MAP[WORLD_BIOME_MAP[token]] || 'mount-warhorse';
  if (/water|coast|archipelago|reef|sea/.test(token)) return 'mount-sea-steed';
  if (/swamp|marsh|bog|mire|jungle/.test(token)) return 'mount-swamp-beast';
  if (/desert|sand|dune|volcan/.test(token)) return 'mount-camel';
  if (/snow|tundra|frost|ice|forest|fey|karst/.test(token)) return 'mount-stag';
  return 'mount-warhorse';
}

export function enemyThreatLevel(pointId = '', age = 0) {
  const base = pointId === 'guard-exit' || pointId.includes('dragon') || pointId.includes('boss') ? 7
    : pointId === 'guard-shrine' ? 3
    : (pointId === 'guard-cache' || pointId === 'guard-outpost') ? 2
    : 1;
  return Math.max(1, Math.min(7, base + Math.floor((Number(age) || 0) / 2)));
}

export function resolveGuardThreatLevel(state, guardCellKey = '', pointId = '') {
  const packTier = state?.adventure?.encounterPacks?.[guardCellKey]?.tier;
  if (Number.isFinite(packTier)) {
    return Math.max(1, Math.min(7, Math.round(packTier)));
  }
  return enemyThreatLevel(pointId, state?.age ?? 0);
}

export function adventureAnchorLabel({ kind, resourceId = '', creatureName = '', amount = '', level = null, hovered = false, engaged = false }) {
  if (kind === 'cache') return hovered ? `+${amount} ${resourceId}` : null;
  if (kind === 'guard') {
    const name = creatureName || 'Guard';
    if (Number.isFinite(level) && level > 0) return `Lvl ${Math.max(1, Math.min(7, Math.round(level)))} · ${name}`;
    return engaged ? `${name}` : name;
  }
  return null;
}

export function routeTurnLimitIndex(cells, stepCostFn, availableMoves, startCell = null) {
  if (!Array.isArray(cells) || cells.length === 0 || !Number.isFinite(availableMoves) || availableMoves <= 0) return -1;
  let spent = 0;
  let lastReachable = -1;
  for (let i = 0; i < cells.length; i += 1) {
    const prevCell = i === 0 ? startCell : cells[i - 1];
    const step = typeof stepCostFn === 'function' ? stepCostFn(cells[i], i, prevCell) : 1;
    if (spent + step <= availableMoves) {
      spent += step;
      lastReachable = i;
    } else {
      break;
    }
  }
  return lastReachable;
}

export function segmentAdventureRoute(startCell, cells, stepCostFn, availableMoves) {
  if (!Array.isArray(cells) || cells.length === 0) {
    return {
      currentTurnCells: [],
      futureTurnCells: [],
      currentTurnPoints: [],
      futureTurnPoints: [],
      turnLimitIndex: -1,
      turnThresholdCell: null,
      isMultiTurn: false,
    };
  }
  const turnLimitIndex = routeTurnLimitIndex(cells, stepCostFn, availableMoves, startCell);
  const currentTurnCells = turnLimitIndex >= 0 ? cells.slice(0, turnLimitIndex + 1) : [];
  const futureTurnCells = turnLimitIndex >= 0 ? cells.slice(turnLimitIndex + 1) : [...cells];
  const currentTurnPoints = currentTurnCells.length && Array.isArray(startCell)
    ? [startCell, ...currentTurnCells]
    : currentTurnCells;
  const anchorForFuture = turnLimitIndex >= 0 ? cells[turnLimitIndex] : startCell;
  const futureTurnPoints = futureTurnCells.length && Array.isArray(anchorForFuture)
    ? [anchorForFuture, ...futureTurnCells]
    : futureTurnCells;
  const turnThresholdCell = futureTurnCells.length > 0 && turnLimitIndex >= 0 ? cells[turnLimitIndex] : null;
  return {
    currentTurnCells,
    futureTurnCells,
    currentTurnPoints,
    futureTurnPoints,
    turnLimitIndex,
    turnThresholdCell,
    isMultiTurn: futureTurnCells.length > 0,
  };
}

export function adventureGroundDetails(geo, worldId = '') {
  const details = [];
  if (!geo) return details;
  const isVolcanic = /volcanic|underworld|blood|gunpowder|industrial/i.test(String(worldId));
  for (const site of geo.sites || []) {
    if (!Array.isArray(site.rect)) continue;
    const [left, top, width, height] = site.rect;
    details.push({
      id: `ground-${site.id}`,
      kind: 'worn-earth',
      siteId: site.id,
      cellX: left + width / 2,
      cellY: top + height * 0.86,
      rx: Math.max(38, width * 26),
      ry: Math.max(16, height * 11),
    });
  }
  const anchors = geo.anchors || {};
  for (const [id, pt] of Object.entries(anchors)) {
    if (!Array.isArray(pt)) continue;
    details.push({
      id: `ground-${id}`,
      kind: isVolcanic && id.startsWith('guard') ? 'scorch' : 'worn-patch',
      anchorId: id,
      cellX: pt[0],
      cellY: pt[1],
      rx: id.startsWith('guard') ? 32 : 24,
      ry: id.startsWith('guard') ? 13 : 10,
    });
  }
  return details;
}

export function adventureSceneryProps(geo, worldId = '') {
  if (!geo) return [];
  const roadCells = new Set();
  for (const road of geo.roads || []) {
    for (const [rx, ry] of road) roadCells.add(`${rx},${ry}`);
  }
  const siteCells = new Set();
  for (const site of geo.sites || []) {
    const [sx, sy, sw, sh] = site.rect || [0, 0, 0, 0];
    for (let y = Math.floor(sy) - 1; y <= Math.ceil(sy + sh); y += 1) {
      for (let x = Math.floor(sx) - 1; x <= Math.ceil(sx + sw); x += 1) {
        siteCells.add(`${x},${y}`);
      }
    }
    if (Array.isArray(site.approach)) siteCells.add(`${site.approach[0]},${site.approach[1]}`);
  }
  for (const pt of Object.values(geo.anchors || {})) {
    if (Array.isArray(pt)) siteCells.add(`${Math.floor(pt[0])},${Math.floor(pt[1])}`);
  }
  const kindForWorld = /snow|frost|winter/i.test(String(worldId))
    ? ['pine', 'boulder', 'pine', 'ruin-pillar']
    : /volcanic|underworld|blood/i.test(String(worldId))
      ? ['basalt-spire', 'dead-tree', 'boulder', 'ruin-pillar']
      : /desert|badlands|sand/i.test(String(worldId))
        ? ['sandstone-rock', 'dead-tree', 'ruin-pillar', 'boulder']
        : ['tree', 'pine', 'boulder', 'ruin-pillar'];
  const props = [];
  const candidates = [
    [2.2, 2.6], [5.8, 1.9], [9.4, 2.4], [13.2, 2.2],
    [1.8, 5.4], [6.7, 5.6], [10.6, 5.3], [14.2, 5.7],
    [3.4, 7.6], [8.2, 7.8], [12.4, 7.5],
  ];
  for (let i = 0; i < candidates.length; i += 1) {
    const [cx, cy] = candidates[i];
    const gx = Math.floor(cx);
    const gy = Math.floor(cy);
    if (gx < 0 || gy < 0 || gx >= (geo.cols || 16) || gy >= (geo.rows || 9)) continue;
    if (roadCells.has(`${gx},${gy}`) || siteCells.has(`${gx},${gy}`)) continue;
    props.push({
      id: `scenery-${i}`,
      kind: kindForWorld[i % kindForWorld.length],
      x: cx,
      y: cy,
      scale: 0.88 + (i % 3) * 0.1,
    });
  }
  return props;
}

export function adventureAmbientEffects(geo, worldId = '', reducedMotion = false) {
  if (!geo || reducedMotion) return [];
  const effects = [];
  const isVolcanic = /volcanic|underworld|blood/i.test(String(worldId));
  for (const site of geo.sites || []) {
    const [left, top, width, height] = site.rect || [0, 0, 1, 1];
    if (site.id === 'town' || site.id === 'mill') {
      effects.push({
        id: `ambient-smoke-${site.id}`,
        kind: 'chimney-smoke',
        x: left + width * 0.52,
        y: top + height * 0.18,
      });
    }
    if (site.id === 'shrine') {
      effects.push({
        id: `ambient-sparkle-${site.id}`,
        kind: 'crystal-sparkle',
        x: left + width * 0.5,
        y: top + height * 0.45,
      });
    }
  }
  const blocked = geo.blocked || [];
  for (let i = 0; i < blocked.length; i += 3) {
    const [bx, by] = blocked[i];
    effects.push({
      id: `ambient-surface-${i}`,
      kind: isVolcanic ? 'lava-glow' : 'water-shimmer',
      x: bx + 0.5,
      y: by + 0.5,
    });
    if (effects.length >= 8) break;
  }
  effects.push({
    id: 'ambient-bird-0',
    kind: 'bird',
    x: Math.min((geo.cols || 16) - 2, 10.5),
    y: 2.1,
  });
  return effects;
}

export function permanentHeroLabel() {
  return null;
}

export function adventureTravelMotion(reducedMotion, from, path, now) {
  if (reducedMotion || !Array.isArray(path) || path.length === 0) return null;
  return { points: [from, ...path], started: now, duration: Math.max(0.35, path.length * 0.45) };
}

export function depthComesAfter(groundY, travelerY) {
  return Number.isFinite(groundY) && Number.isFinite(travelerY) && groundY > travelerY;
}

export function exitPassageState(unlocked) {
  return unlocked
    ? { barrier: false, passage: '#f6e7b2', lock: false }
    : { barrier: true, passage: '#140e0b', lock: true };
}

export function assetIdForAnchor(point) {
  if (!point) return null;
  if (point.kind === 'guard') return null;
  return RESOURCE_ASSET[point.id] || null;
}

export function assetIdForCreature(creature) {
  return CREATURE_ASSET[creature] || null;
}

export function assetIdForSite(siteId, worldId) {
  if (siteId === 'shrine') return SHRINE_ASSET[worldId] || null;
  if (siteId === 'exit') return EXIT_ASSET[worldId] || null;
  return SITE_ASSET[siteId] || null;
}

export function displayHeightFor(category, creature = null) {
  if (category === 'enemy' && (creature === 'wyvern' || creature?.startsWith('dragon-'))) return DISPLAY_HEIGHT.dragon || 86;
  if (category === 'enemy' && creature === 'wyvern') return DISPLAY_HEIGHT.wyvern;
  return DISPLAY_HEIGHT[category] ?? DISPLAY_HEIGHT.resource;
}

export function usefulMapFraction(source, viewportWidth, viewportHeight, point) {
  const scale = Math.max(viewportWidth / source[0], viewportHeight / source[1]);
  const viewW = Math.min(source[0], viewportWidth / scale);
  const viewH = Math.min(source[1], viewportHeight / scale);
  const fraction = (viewW * viewH) / (source[0] * source[1]);
  const edges = scale >= viewportWidth / source[0] - 1e-9 && scale >= viewportHeight / source[1] - 1e-9;
  return { fraction, edgesCovered: edges, viewW, viewH, scale, point: point || null };
}
