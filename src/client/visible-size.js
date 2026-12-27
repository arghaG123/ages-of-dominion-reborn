// Visible size is CSS pixels after the camera scale. A world-unit cap and a CSS cap
// both apply, and the smaller one limits the longer visible side and the shorter side.

export function visibleBox(plate, requestedHeight, cssPerWorld) {
  const scale = Number.isFinite(cssPerWorld) && cssPerWorld > 0 ? cssPerWorld : 1;
  const height0 = Number.isFinite(requestedHeight) && requestedHeight > 0 ? requestedHeight : 0;
  const srcW = Number(plate?.width) > 0 ? Number(plate.width) : height0;
  const srcH = Number(plate?.height) > 0 ? Number(plate.height) : height0;
  const aspect = srcH > 0 ? srcW / srcH : 1;
  let height = height0;
  let width = height * aspect;
  const caps = [];
  if (Number.isFinite(plate?.maxVisibleCssPx) && plate.maxVisibleCssPx > 0) caps.push(plate.maxVisibleCssPx);
  if (Number.isFinite(plate?.staticMaxHeight) && plate.staticMaxHeight > 0) {
    caps.push(plate.staticMaxHeight);
    caps.push(plate.staticMaxHeight * scale);
  }
  if (!caps.length && Number.isFinite(plate?.defaultVisibleCssPx) && plate.defaultVisibleCssPx > 0) caps.push(plate.defaultVisibleCssPx);
  let capCss = null;
  if (caps.length && height > 0) {
    capCss = Math.min(...caps);
    const longest = Math.max(width * scale, height * scale);
    if (longest > capCss) {
      const fitted = capCss / longest;
      width *= fitted;
      height *= fitted;
    }
  }
  return {
    width,
    height,
    cssWidth: width * scale,
    cssHeight: height * scale,
    capCss,
  };
}

export function footAwareVisibleBox(plate, requestedHeight, cssPerWorld, groundY, offsetY = 0, topMarginCss = 12) {
  const scale = Number.isFinite(cssPerWorld) && cssPerWorld > 0 ? cssPerWorld : 1;
  const width = Number(plate?.width);
  const height = Number(plate?.height);
  const footY = Number(plate?.foot?.[1]);
  if (!(width > 0 && height > 0 && footY > 0 && footY <= 1 && Number.isFinite(groundY) && Number.isFinite(offsetY))) {
    throw new RangeError('Foot-aware art needs positive dimensions, a normalized foot, and a finite ground position');
  }
  const aspect = width / height;
  const availableCssHeight = Math.max(0, (groundY * scale + offsetY - topMarginCss) / footY);
  const frameCap = availableCssHeight * Math.max(1, aspect);
  const declaredCap = Number(plate.maxVisibleCssPx) > 0 ? Number(plate.maxVisibleCssPx) : Infinity;
  if (!(frameCap > 0)) throw new RangeError('Art foot is above the visible scene area');
  return visibleBox({ ...plate, maxVisibleCssPx: Math.min(declaredCap, frameCap) }, requestedHeight, scale);
}

export const ROLE_SHOWCASE_HEIGHT_TARGETS = Object.freeze({
  heavy: 168,
  melee: 148,
  ranged: 132,
});

// Measured opaque [visibleHeightFraction, bottomPadFraction, visibleWidthFraction] for troop plates.
export const TROOP_VISIBLE_BOUNDS = Object.freeze({
  '0-melee': [0.9978, 0.0011, 0.9971],
  '0-ranged': [1.0, 0.0, 1.0],
  '0-heavy': [0.9355, 0.0361, 0.6587],
  '1-melee': [0.8726, 0.0483, 0.7119],
  '1-ranged': [0.8262, 0.1353, 0.5571],
  '1-heavy': [0.9819, 0.0085, 0.9558],
  '2-melee': [0.8447, 0.0928, 0.374],
  '2-ranged': [0.834, 0.0654, 0.5449],
  '2-heavy': [0.8652, 0.0947, 0.7769],
  '3-melee': [0.9797, 0.0102, 0.9066],
  '3-ranged': [0.9791, 0.0105, 0.9624],
  '3-heavy': [0.9792, 0.0104, 0.9751],
  '4-melee': [0.9165, 0.0518, 0.6924],
  '4-ranged': [0.7417, 0.1836, 0.5562],
  '4-heavy': [0.561, 0.3286, 0.7681],
  '5-melee': [0.9826, 0.0087, 0.7444],
  '5-ranged': [0.9978, 0.0011, 0.9968],
  '5-heavy': [0.9979, 0.001, 0.9976],
  '6-melee': [0.793, 0.1357, 0.4858],
  '6-ranged': [0.9801, 0.0105, 0.9635],
  '6-heavy': [0.9813, 0.0099, 0.9708],
  '7-melee': [0.835, 0.0786, 0.7891],
  '7-ranged': [0.8193, 0.0947, 0.2832],
  '7-heavy': [0.7798, 0.0923, 0.9619],
});

export function showcaseSpriteMetrics(role, plate, key, maxBoxHeight = 210) {
  const targetVisibleHeight = ROLE_SHOWCASE_HEIGHT_TARGETS[role] ?? ROLE_SHOWCASE_HEIGHT_TARGETS.melee;
  const bounds = TROOP_VISIBLE_BOUNDS[key] || [1, 0, 1];
  const visH = bounds[0] > 0 ? bounds[0] : 1;
  const bottomPad = bounds[1] >= 0 ? bounds[1] : 0;
  const rawBoxHeight = targetVisibleHeight / visH;
  const fitted = visibleBox(
    { width: plate?.width || 1, height: plate?.height || 1 },
    Math.min(maxBoxHeight, rawBoxHeight),
    1,
  );
  const boxHeight = fitted.height || Math.min(maxBoxHeight, rawBoxHeight);
  const scale = rawBoxHeight > boxHeight && boxHeight > 0 ? rawBoxHeight / boxHeight : 1;
  const footShiftY = bottomPad * boxHeight * scale;
  return {
    targetVisibleHeight,
    boxHeight,
    scale,
    footShiftY,
    visibleHeight: boxHeight * scale * visH,
  };
}
