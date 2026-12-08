export const TARGET_PX = 48;
export function targetSourceSize(scale) { return TARGET_PX / scale; }
export function project(matrix, [x, y]) { const [a,b,c,d,e,f] = matrix; return [a*x+c*y+e,b*x+d*y+f]; }
export function inverse(matrix, [x, y]) {
  const [a,b,c,d,e,f] = matrix, det = a*d-b*c;
  if (Math.abs(det) < 1e-8) throw new Error('Noninvertible camera');
  return [(d*(x-e)-c*(y-f))/det,(-b*(x-e)+a*(y-f))/det];
}
function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

export function boundsOf(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

export function unionBounds(a, b) {
  return { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) };
}

export function transformedBounds(matrix, width, height) {
  const [a, b, e] = matrix[0];
  const [c, d, f] = matrix[1];
  return boundsOf([[0, 0], [width, 0], [width, height], [0, height]].map(([x, y]) => [a * x + b * y + e, c * x + d * y + f]));
}

// One uniform scale. A focus box, plus hitPx of screen margin, stays inside the stage.
// Cover is used only when that box still fits; otherwise the scale drops and aspect stays.
export function camera(source, width, height, focus = null, hitPx = 0) {
  const contain = Math.min(width / source[0], height / source[1]);
  const cover = Math.max(width / source[0], height / source[1]);
  let scale = !focus && contain * source[0] < width * 0.8 ? cover : contain;
  if (focus) {
    const spanX = Math.max(1e-6, focus.maxX - focus.minX);
    const spanY = Math.max(1e-6, focus.maxY - focus.minY);
    const roomW = width - hitPx * 2;
    const roomH = height - hitPx * 2;
    const fit = roomW > 0 && roomH > 0 ? Math.min(roomW / spanX, roomH / spanY) : contain;
    scale = Math.min(cover, fit);
  }
  const viewW = width / scale;
  const viewH = height / scale;
  const pad = focus ? hitPx / scale : 0;
  const minX = focus ? focus.minX - pad : 0;
  const minY = focus ? focus.minY - pad : 0;
  const maxX = focus ? focus.maxX + pad : source[0];
  const maxY = focus ? focus.maxY + pad : source[1];
  let originX = focus ? minX + (maxX - minX - viewW) / 2 : (source[0] - viewW) / 2;
  let originY = focus ? minY + (maxY - minY - viewH) / 2 : (source[1] - viewH) / 2;
  originX = placeWindow(originX, viewW, source[0]);
  originY = placeWindow(originY, viewH, source[1]);
  const mode = Math.abs(scale - cover) < 1e-9 ? 'cover' : Math.abs(scale - contain) < 1e-9 ? 'contain' : 'fit';
  return { scale, offset: [-originX * scale, -originY * scale], mode, window: [originX, originY, viewW, viewH] };
}

export function coverCamera(source, width, height) {
  if (![...source, width, height].every(Number.isFinite) || source[0] <= 0 || source[1] <= 0 || width <= 0 || height <= 0) {
    throw new RangeError('A cover camera needs positive dimensions');
  }
  const scale = Math.max(width / source[0], height / source[1]);
  const viewWidth = width / scale;
  const viewHeight = height / scale;
  const originX = (source[0] - viewWidth) / 2;
  const originY = (source[1] - viewHeight) / 2;
  return {
    scale,
    offset: [-originX * scale, -originY * scale],
    mode: 'cover',
    window: [originX, originY, viewWidth, viewHeight],
  };
}

// A bounded Adventure camera covers the stage at every zoom. Its offset is
// shared by terrain, actors, routes and inverse input picking.
export function adventureCamera(source, width, height, point, zoom = 1) {
  const base = coverCamera(source, width, height);
  if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite) || !Number.isFinite(zoom)) {
    throw new RangeError('Invalid Adventure camera');
  }
  const scale = base.scale * clamp(zoom, 1, 3);
  const offset = [
    clamp(width / 2 - point[0] * scale, width - source[0] * scale, 0),
    clamp(height / 2 - point[1] * scale, height - source[1] * scale, 0),
  ];
  return { scale, offset, mode: 'adventure-cover', window: [-offset[0] / scale, -offset[1] / scale, width / scale, height / scale] };
}

// Smooth mouse-wheel zoom anchored at the cursor position so the world point
// beneath the pointer remains stationary until world boundaries clamp it.
export function wheelZoomAdventureCamera(source, width, height, currentCenter, currentZoom = 1, cursorStageOffset = null, deltaY = 0) {
  const z0 = clamp(Number.isFinite(currentZoom) ? currentZoom : 1, 1, 3);
  const z1 = clamp(z0 * Math.exp(-(Number(deltaY) || 0) * 0.0015), 1, 3);
  const fit0 = adventureCamera(source, width, height, currentCenter, z0);
  const cursorX = Array.isArray(cursorStageOffset) && Number.isFinite(cursorStageOffset[0])
    ? clamp(cursorStageOffset[0], 0, width)
    : width / 2;
  const cursorY = Array.isArray(cursorStageOffset) && Number.isFinite(cursorStageOffset[1])
    ? clamp(cursorStageOffset[1], 0, height)
    : height / 2;
  const cursorSource = [
    clamp((cursorX - fit0.offset[0]) / fit0.scale, 0, source[0]),
    clamp((cursorY - fit0.offset[1]) / fit0.scale, 0, source[1]),
  ];
  const base = coverCamera(source, width, height);
  const scale1 = base.scale * z1;
  const desiredCenter = [
    cursorSource[0] + (width / 2 - cursorX) / scale1,
    cursorSource[1] + (height / 2 - cursorY) / scale1,
  ];
  const fit1 = adventureCamera(source, width, height, desiredCenter, z1);
  const center = [
    fit1.window[0] + fit1.window[2] / 2,
    fit1.window[1] + fit1.window[3] / 2,
  ];
  return { zoom: z1, center, fit: fit1, cursorSource };
}

// Smoothly interpolates the Adventure camera center toward a target point,
// snapping immediately when reduced motion is enabled or within epsilon.
export function lerpAdventureCameraCenter(currentCenter, targetCenter, alpha = 0.22, reducedMotion = false, snapEpsilon = 0.5) {
  if (!Array.isArray(targetCenter) || targetCenter.length !== 2 || !targetCenter.every(Number.isFinite)) {
    throw new RangeError('Invalid target camera center');
  }
  if (reducedMotion || !Array.isArray(currentCenter) || currentCenter.length !== 2 || !currentCenter.every(Number.isFinite)) {
    return [targetCenter[0], targetCenter[1]];
  }
  const dx = targetCenter[0] - currentCenter[0];
  const dy = targetCenter[1] - currentCenter[1];
  if (Math.hypot(dx, dy) <= snapEpsilon) {
    return [targetCenter[0], targetCenter[1]];
  }
  const t = clamp(Number.isFinite(alpha) ? alpha : 0.22, 0.01, 1);
  return [currentCenter[0] + dx * t, currentCenter[1] + dy * t];
}

// Projects the visible Adventure camera window into grid-space bounds for the minimap frustum indicator.
export function minimapViewportFrustum(fit, worldToSource, cols = 16, rows = 9) {
  if (!fit?.window || !Array.isArray(worldToSource) || worldToSource.length < 6) return null;
  const [wx, wy, ww, wh] = fit.window;
  if (![wx, wy, ww, wh].every(Number.isFinite) || ww <= 0 || wh <= 0) return null;
  let corners;
  try {
    corners = [
      inverse(worldToSource, [wx, wy]),
      inverse(worldToSource, [wx + ww, wy]),
      inverse(worldToSource, [wx + ww, wy + wh]),
      inverse(worldToSource, [wx, wy + wh]),
    ];
  } catch {
    return null;
  }
  const bounds = boundsOf(corners);
  const x0 = clamp(bounds.minX, 0, cols);
  const y0 = clamp(bounds.minY, 0, rows);
  const x1 = clamp(bounds.maxX, 0, cols);
  const y1 = clamp(bounds.maxY, 0, rows);
  return {
    x: x0,
    y: y0,
    width: Math.max(0.25, x1 - x0),
    height: Math.max(0.25, y1 - y0),
  };
}
export function wideBoardCamera(source, width, height, boardTop, boardBottom) {
  if (width / height < 2) return camera(source, width, height);
  const scale = width / source[0];
  const windowHeight = height / scale;
  const boardSpan = boardBottom - boardTop;
  const edgeMargin = 12;
  if (windowHeight >= boardSpan + edgeMargin * 2) {
    const centerY = (boardTop + boardBottom) / 2;
    const originY = centerY - windowHeight / 2;
    return {
      scale,
      offset: [0, -originY * scale],
      mode: 'cover',
      window: [0, originY, source[0], windowHeight],
    };
  }
  const focus = { minX: 0, minY: boardTop, maxX: source[0], maxY: boardBottom };
  return camera(source, width, height, focus);
}

// Follow a board point while keeping the transformed world painting over the
// complete stage. Side inspectors reduce the useful play width, but they sit
// above the scene and must not expose a blank strip beside a panned map.
export function focusPointCamera(source, stageWidth, stageHeight, visibleWidth, point, minimumScale = 0) {
  const [sourceWidth, sourceHeight] = source;
  const [pointX, pointY] = point;
  if (![sourceWidth, sourceHeight, stageWidth, stageHeight, visibleWidth, pointX, pointY].every(Number.isFinite)
    || sourceWidth <= 0 || sourceHeight <= 0 || stageWidth <= 0 || stageHeight <= 0
    || visibleWidth <= 0 || pointX < 0 || pointX > sourceWidth || pointY < 0 || pointY > sourceHeight) {
    throw new RangeError('A focused camera needs positive dimensions and an in-frame point');
  }
  const targetX = clamp(visibleWidth * 0.7, 0, stageWidth);
  const scaleForFocusAndCoverage = pointX < sourceWidth
    ? (stageWidth - targetX) / (sourceWidth - pointX)
    : stageWidth / sourceWidth;
  const scale = Math.max(minimumScale, stageWidth / sourceWidth, stageHeight / sourceHeight, scaleForFocusAndCoverage);
  const left = stageWidth - sourceWidth * scale;
  const top = stageHeight - sourceHeight * scale;
  const offsetX = clamp(targetX - pointX * scale, left, 0);
  const targetY = stageHeight * 0.68;
  const offsetY = clamp(targetY - pointY * scale, top, 0);
  return {
    scale,
    offset: [offsetX, offsetY],
    mode: 'focus-cover',
    window: [-offsetX / scale, -offsetY / scale, stageWidth / scale, stageHeight / scale],
  };
}

// The side panel sits above the scene. Keep the world fitted to the complete
// stage so opening it does not create letterbox bands; callers still use the
// unobscured width when placing labels and other screen-space affordances.
export function worldViewportWidth(stageWidth, visibleWidth, panelOpen, viewportWidth = stageWidth) {
  return panelOpen ? Math.max(stageWidth, viewportWidth) : visibleWidth;
}

function placeWindow(origin, view, sourceSize) {
  // Keep the painting against the stage. Padding that falls outside the source
  // must not push the terrain down and leave a black band.
  if (view >= sourceSize) return (sourceSize - view) / 2;
  return clamp(origin, 0, sourceSize - view);
}
export function kingdomFocusBounds(geo, hall) {
  const centres = geo.sites.map(site => {
    const [x, y, w, h] = site.rect;
    return project(geo.worldToSource, [x + w / 2, y + h / 2]);
  });
  return unionBounds(boundsOf(centres), transformedBounds(hall.matrix, hall.width, hall.height));
}
