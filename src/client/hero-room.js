// Hero equipment room. Draws the realistic standing class body (hero-bodies-20261011), six slot
// cards with gear icons, class choice cards and the stat strip into the 1376x768 world.
// The backdrop is native SVG (no interior painting exists); it is labelled as such in data-backdrop.
import heroBodies from '../data/hero-bodies-20261011.json' with { type: 'json' };
import gearIcons from '../data/gear-icons-20261007.json' with { type: 'json' };
import { HERO_SLOT_COLUMNS, heroStage } from './presentation.js';
import { visibleBox } from './visible-size.js';
import { computeBootOverlayRects, isWearLayerSupported, paintWornSlots, WORN_ANCHORS } from './actor.js';
import { gearBonus } from '../core/rules.js';
import kitEras from '../data/hero-kit-eras-20261017.json' with { type: 'json' };

// Four kit eras across eight ages (MASTER-PLAN): ancient, medieval, powder, mech.
export function kitEra(age) {
  return ['ancient', 'ancient', 'ancient', 'medieval', 'powder', 'powder', 'mech', 'mech'][age] || 'ancient';
}

// Without an age, this is the reviewed base plate. With an age, it is that age's kit era
// when a reviewed plate for the era exists.
export function heroBody(classId, age = null) {
  const body = heroBodies.bodies?.[classId] || null;
  if (!body || !Number.isInteger(age)) return body;
  const era = kitEra(age);
  const variant = kitEras.classes?.[classId]?.[era];
  if (!variant?.file) return body;
  return {
    ...body,
    file: variant.file,
    sha256: variant.sha256,
    bytes: variant.bytes,
    width: variant.width,
    height: variant.height,
    foot: variant.foot,
    id: variant.id || `${classId}-${era}`,
    depictedKitEra: era,
    depictedKitEvidence: variant.depictedKitEvidence || body.depictedKitEvidence || '',
  };
}

// A standing plate is worn-kit art only when its reviewed era is the campaign kit era.
// An unverified plate may still be shown, and the caller must say that the era is unverified.
export function bodyMatchesKit(body, age) {
  if (!body?.depictedKitEra) return false;
  return body.depictedKitEra === kitEra(age);
}

// Worn gear keeps the icon for that item's own age. Empty slots and artifacts have no gear plate.
export function selectGearIcon(icons, slot, item) {
  if (!item || item.kind === 'artifact' || !Number.isInteger(item.age)) return null;
  return (icons || []).find(icon => icon.slot === slot && icon.age === item.age) || null;
}

const weaponWearLayer = (file, rotate = 0) => ({
  file,
  aspect: 1.5,
  sourceAnchor: [0.78, 0.72],
  assetRole: 'held-prop',
  nativeAlpha: true,
  rotate,
});
const WORN_WEAPONS_BY_AGE = {
  0: weaponWearLayer('assets/derivatives/worn-gear-20261018/flint-club-stone.png'),
  1: weaponWearLayer('assets/derivatives/worn-gear-20261020/weapon-bronze.png'),
  2: weaponWearLayer('assets/derivatives/worn-gear-20261020/weapon-iron.png'),
  3: weaponWearLayer('assets/derivatives/worn-gear-20261020/weapon-medieval.png', -96),
  4: weaponWearLayer('assets/derivatives/worn-gear-20261020/weapon-gunpowder.png'),
  5: weaponWearLayer('assets/derivatives/worn-gear-20261020/weapon-industrial.png'),
  6: weaponWearLayer('assets/derivatives/worn-gear-20261020/weapon-modern.png'),
  7: weaponWearLayer('assets/derivatives/worn-gear-20261020/weapon-future.png'),
};
export function wornWeaponArt(item, classId = 'knight') {
  if (item?.kind !== 'gear' || item.slot !== 'weapon') return null;
  const base = WORN_WEAPONS_BY_AGE[item.age];
  if (!base) return null;
  if (classId === 'knight') return base;
  return { ...base, fit: { w: 0.56, h: 0.30 }, rotate: -8 };
}

// The forge can preview the age's generic workpiece for any class. This art is a recipe/carried-item
// illustration only; class-specific held-prop rules remain enforced by wornWeaponArt above.
export function forgeWeaponPreviewArt(age) {
  return Number.isInteger(age) ? WORN_WEAPONS_BY_AGE[age]?.file || null : null;
}

// Large source-backed workpiece pose for the Forge anvil in the 1376x768 scene.
// Keep the full diagonal blade left of the M22 recipe panel while it rests across the anvil.
const FORGE_WORKPIECE_FRAME = Object.freeze({ x: 285, y: 288.333, width: 500, height: 333.333, rotation: -33 });
export function forgeWeaponPreviewPose(age) {
  return forgeWeaponPreviewArt(age) ? { ...FORGE_WORKPIECE_FRAME } : null;
}

const wearableLayer = (file, w, h, fit, extra = {}) => ({
  file,
  aspect: w / h,
  sourceAnchor: [0.5, 0.5],
  fit,
  assetRole: 'wearable-layer',
  nativeAlpha: true,
  ...extra,
});

const GENERIC_WEARABLES = {
  helm: {
    0: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-stone-helm.png', 862, 574, { w: 0.27, h: 0.068 }, { sourceAnchor: [0.5, 0.85] }),
    1: wearableLayer('assets/derivatives/visual-repair-20261221/gear/gear-bronze-helm-clean.png', 473, 883, { w: 0.36, h: 0.180 }, { sourceAnchor: [0.5, 0.66] }),
    2: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-iron-helm.png', 641, 797, { w: 0.27, h: 0.130 }, { sourceAnchor: [0.5, 0.35] }),
    3: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-medieval-helm.png', 564, 856, { w: 0.27, h: 0.130 }, { sourceAnchor: [0.5, 0.35] }),
    4: wearableLayer('assets/derivatives/image-residual-executor-20261007/actors/gear/gear-gunpowder-helm.png', 828, 652, { w: 0.38, h: 0.120 }, { sourceAnchor: [0.5, 0.66] }),
    5: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-industrial-helm.png', 877, 634, { w: 0.31, h: 0.095 }, { sourceAnchor: [0.5, 0.82] }),
    6: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-modern-helm.png', 826, 851, { w: 0.28, h: 0.120 }, { sourceAnchor: [0.5, 0.56] }),
    7: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-future-helm.png', 726, 871, { w: 0.28, h: 0.125 }, { sourceAnchor: [0.5, 0.36] }),
  },
  offhand: {
    0: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-stone-offhand.png', 760, 842, { w: 0.32, h: 0.22 }),
    1: wearableLayer('assets/derivatives/image-residual-executor-20261007/actors/gear/gear-bronze-offhand.png', 736, 806, { w: 0.32, h: 0.22 }),
    2: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-iron-offhand.png', 504, 805, { w: 0.30, h: 0.23 }),
    3: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-medieval-offhand.png', 714, 945, { w: 0.32, h: 0.23 }),
    4: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-gunpowder-offhand.png', 967, 966, { w: 0.32, h: 0.22 }),
    5: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-industrial-offhand.png', 816, 844, { w: 0.32, h: 0.22 }),
    6: wearableLayer('assets/derivatives/visual-repair-20261218/gear/gear-modern-offhand.png', 776, 929, { w: 0.34, h: 0.23 }),
    7: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-future-offhand.png', 851, 854, { w: 0.20, h: 0.135 }, { sourceAnchor: [0.45, 0.55], rotate: 18 }),
  },
  armor: {
    0: wearableLayer('assets/derivatives/visual-repair-20261218/gear/gear-stone-armor.png', 741, 893, { w: 0.52, h: 0.275 }),
    1: wearableLayer('assets/derivatives/visual-repair-20261218/gear/gear-bronze-armor.png', 450, 809, { w: 0.52, h: 0.28 }),
    2: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-iron-armor.png', 943, 942, { w: 0.54, h: 0.28 }),
    3: wearableLayer('assets/derivatives/visual-repair-20261227/gear/gear-medieval-armor-cuirass.png', 548, 919, { w: 0.44, h: 0.31 }, { sourceAnchor: [0.5, 0.44] }),
    4: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-gunpowder-armor.png', 824, 940, { w: 0.54, h: 0.28 }),
    5: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-industrial-armor.png', 638, 831, { w: 0.52, h: 0.28 }),
    6: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-modern-armor.png', 899, 854, { w: 0.52, h: 0.275 }),
    7: wearableLayer('assets/derivatives/visual-repair-20261221/gear/gear-future-armor-clean.png', 564, 907, { w: 0.50, h: 0.29 }, { sourceAnchor: [0.5, 0.45] }),
  },
  boots: {
    0: wearableLayer('assets/derivatives/visual-repair-20261218/gear/gear-stone-boots.png', 866, 849, { w: 0.50, h: 0.168 }, { pairSplit: 0.5, pairAnchorY: 0.96, cuffCenterX: [0.353, 0.644] }),
    1: wearableLayer('assets/derivatives/visual-repair-20261225/gear/gear-bronze-boots-clean.png', 1368, 807, { w: 0.46, h: 0.152 }, { pairSplit: 0.5, pairAnchorY: 0.96, cuffCenterX: [0.711, 0.288] }),
    2: wearableLayer('assets/derivatives/visual-repair-20261225/gear/gear-iron-boots-clean.png', 1420, 777, { w: 0.50, h: 0.168 }, { pairSplit: 0.5, pairAnchorY: 0.96, cuffCenterX: [0.739, 0.260] }),
    3: wearableLayer('assets/derivatives/visual-repair-20261225/gear/gear-medieval-boots-clean.png', 1452, 762, { w: 0.50, h: 0.168 }, { pairSplit: 0.5, pairAnchorY: 0.96, cuffTopFrac: 0.28, cuffCenterX: [0.754, 0.244] }),
    4: wearableLayer('assets/derivatives/visual-repair-20261218/gear/gear-gunpowder-boots.png', 826, 806, { w: 0.50, h: 0.168 }, { pairSplit: 0.5, pairAnchorY: 0.96, cuffCenterX: [0.368, 0.630] }),
    5: wearableLayer('assets/derivatives/visual-repair-20261225/gear/gear-industrial-boots-clean.png', 1320, 825, { w: 0.50, h: 0.168 }, { pairSplit: 0.5, pairAnchorY: 0.96, cuffCenterX: [0.705, 0.294] }),
    6: wearableLayer('assets/derivatives/visual-repair-20261225/gear/gear-modern-boots-clean.png', 1136, 709, { w: 0.50, h: 0.168 }, { pairSplit: 0.5, pairAnchorY: 0.96, cuffCenterX: [0.683, 0.315] }),
    7: wearableLayer('assets/derivatives/visual-repair-20261218/gear/gear-future-boots.png', 860, 833, { w: 0.50, h: 0.168 }, { pairSplit: 0.5, pairAnchorY: 0.96, cuffCenterX: [0.602, 0.416] }),
  },
  accessory: {
    0: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-stone-accessory.png', 619, 695, { w: 0.085, h: 0.036 }),
    1: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-bronze-accessory.png', 843, 526, { w: 0.10, h: 0.038 }),
    2: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-iron-accessory.png', 838, 674, { w: 0.085, h: 0.036 }),
    3: wearableLayer('assets/derivatives/visual-repair-20261218/gear/gear-medieval-accessory.png', 646, 707, { w: 0.085, h: 0.036 }),
    4: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-gunpowder-accessory.png', 754, 853, { w: 0.13, h: 0.066 }),
    5: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-industrial-accessory.png', 935, 597, { w: 0.14, h: 0.055 }),
    6: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-modern-accessory.png', 810, 856, { w: 0.13, h: 0.066 }),
    7: wearableLayer('assets/derivatives/image-vertex-repair-20261009/actors/gear/gear-future-accessory.png', 748, 762, { w: 0.085, h: 0.044 }),
  },
};

const HERO_WEARABLES = {
  paladin: {
    armor: {
      3: wearableLayer('assets/derivatives/visual-repair-20261227/gear/gear-medieval-armor-cuirass.png', 548, 919, { w: 0.56, h: 0.355 }, { sourceAnchor: [0.5, 0.44], anchor: [0.495, 0.296] }),
    },
  },
  knight: {
    armor: {
      3: wearableLayer('assets/derivatives/visual-repair-20261227/gear/gear-medieval-armor-cuirass.png', 548, 919, { w: 0.52, h: 0.34 }, { sourceAnchor: [0.5, 0.44], anchor: [0.509, 0.290] }),
    },
    helm: {
      7: {
        file: 'assets/derivatives/visual-repair-20261020/hero-gear/class-knight-future-helm-v1.png',
        aspect: 1144 / 1375,
        sourceAnchor: [0.5, 0.36],
        fit: { w: 0.30, h: 0.13 },
        assetRole: 'wearable-layer',
        nativeAlpha: true,
      },
    },
    offhand: {
      7: {
        file: 'assets/derivatives/visual-repair-20261020/hero-gear/class-knight-future-offhand-v1.png',
        aspect: 1312 / 1199,
        sourceAnchor: [0.12, 0.83],
        fit: { w: 0.34, h: 0.24 },
        assetRole: 'wearable-layer',
        nativeAlpha: true,
      },
    },
    armor: {
      7: {
        file: 'assets/derivatives/visual-repair-20261020/hero-gear/class-knight-future-armor-v1.png',
        aspect: 1222 / 1287,
        sourceAnchor: [0.5, 0.5],
        fit: { w: 0.52, h: 0.27 },
        assetRole: 'wearable-layer',
        nativeAlpha: true,
      },
    },
    boots: {
      7: {
        file: 'assets/derivatives/visual-repair-20261020/hero-gear/class-knight-future-boots-v2.png',
        aspect: 1.5,
        sourceAnchor: [0.5, 0.45],
        fit: { w: 0.62, h: 0.25 },
        pairSplit: 0.5,
        pairAnchorY: 0.885,
        cuffTopFrac: 0.20,
        cuffCenterX: [0.443, 0.302],
        assetRole: 'wearable-layer',
        nativeAlpha: true,
      },
    },
    accessory: {
      7: {
        file: 'assets/derivatives/visual-repair-20261020/hero-gear/class-knight-future-accessory-v1.png',
        aspect: 1,
        sourceAnchor: [0.5, 0.5],
        fit: { w: 0.22, h: 0.16 },
        assetRole: 'wearable-layer',
        nativeAlpha: true,
      },
    },
  },
};
export function wornGearArt(item, classId = 'knight') {
  if (item?.kind !== 'gear') return null;
  if (item.slot === 'weapon') return wornWeaponArt(item, classId);
  return HERO_WEARABLES[classId]?.[item.slot]?.[item.age] || GENERIC_WEARABLES[item.slot]?.[item.age] || null;
}

const bodyMeta = (head, hand, offhand, torso, bootLeft, bootRight, accessory, weaponMask = null, offhandMask = null, extra = null) => ({
  joints: { head, hand, offhand, torso, boots: [(bootLeft[0] + bootRight[0]) / 2, 0.92], accessory },
  bootFeet: { left: bootLeft, right: bootRight },
  weaponMask,
  offhandMask,
  ...(extra || {}),
});

const BODY_META = {
  // Knight
  'class-knight-ancient':            bodyMeta([0.508, 0.038], [0.85, 0.52], [0.16, 0.50], [0.507, 0.305], [0.286, 0.999, 0.27], [0.761, 0.999, 0.28], [0.567, 0.435]),
  'class-knight-medieval-unarmed-v1':bodyMeta([0.520, 0.040], [0.84, 0.52], [0.20, 0.50], [0.509, 0.305], [0.320, 0.994, 0.21], [0.817, 0.982, 0.28], [0.569, 0.435], null, null, {
    shinFeet: { left: [0.350, 0.990, 0.175], right: [0.720, 0.980, 0.190] },
    lowerStrapMask: [
      { points: [[0.408, 0.872], [0.490, 0.872], [0.490, 0.922], [0.396, 0.922], [0.396, 0.895], [0.401, 0.885]] },
      [0.625, 0.875, 0.055, 0.025],
    ],
  }),
  'class-knight-standing-body':      bodyMeta([0.520, 0.040], [0.84, 0.52], [0.20, 0.50], [0.509, 0.305], [0.320, 0.994, 0.21], [0.817, 0.982, 0.28], [0.569, 0.435], null, null, {
    shinFeet: { left: [0.350, 0.990, 0.175], right: [0.720, 0.980, 0.190] },
    lowerStrapMask: [
      { points: [[0.408, 0.872], [0.490, 0.872], [0.490, 0.922], [0.396, 0.922], [0.396, 0.895], [0.401, 0.885]] },
      [0.625, 0.875, 0.055, 0.025],
    ],
  }),
  'class-knight-powder':             bodyMeta([0.575, 0.056], [0.85, 0.52], [0.20, 0.50], [0.542, 0.305], [0.370, 0.999, 0.23], [0.770, 0.983, 0.30], [0.602, 0.435]),
  'class-knight-mech-unarmed-v1':    bodyMeta([0.527, 0.042], [0.85, 0.52], [0.17, 0.50], [0.471, 0.305], [0.285, 0.995, 0.21], [0.715, 0.995, 0.28], [0.471, 0.205], null, null, {
    shinFeet: { left: [0.285, 0.992, 0.18], right: [0.715, 0.975, 0.21] },
  }),
  // Ranger
  'class-ranger-ancient-v2':         bodyMeta([0.496, 0.036], [0.30, 0.50], [0.68, 0.50], [0.508, 0.305], [0.388, 0.968, 0.175], [0.657, 0.996, 0.145], [0.548, 0.435], [
    [0.170, 0.410, 0.095, 0.085],
    { points: [[0.742, 0.390], [1.000, 0.390], [1.000, 0.565], [0.735, 0.565], [0.735, 0.505], [0.742, 0.505]] },
  ], null, {
    weaponReplacedFile: 'assets/derivatives/visual-repair-20261221/bodies/class-ranger-ancient-v2-nobow.png',
    weaponReplacedSha256: '8a3c457a836efd66b50ff4008f95647bb48fa0a2dcfb73d7c8091b4155039e09',
  }),
  'class-ranger-medieval':           bodyMeta([0.355, 0.038], [0.18, 0.53], [0.56, 0.52], [0.367, 0.305], [0.214, 0.984, 0.165], [0.522, 0.999, 0.125], [0.407, 0.435], [
    [0, 0.550, 0.130, 0.100],
    { points: [[0.675, 0.250], [0.950, 0.250], [0.950, 0.560], [0.705, 0.560], [0.695, 0.450], [0.685, 0.350]] },
  ]),
  'class-ranger-standing-body':      bodyMeta([0.355, 0.038], [0.18, 0.53], [0.56, 0.52], [0.367, 0.305], [0.214, 0.984, 0.165], [0.522, 0.999, 0.125], [0.407, 0.435], [
    [0, 0.550, 0.130, 0.100],
    { points: [[0.675, 0.250], [0.950, 0.250], [0.950, 0.560], [0.705, 0.560], [0.695, 0.450], [0.685, 0.350]] },
  ]),
  'class-ranger-powder':             bodyMeta([0.542, 0.038], [0.27, 0.53], [0.77, 0.52], [0.523, 0.305], [0.419, 0.996, 0.26], [0.720, 0.999, 0.15], [0.573, 0.435], [
    { points: [[0.195, 0.215], [0.250, 0.215], [0.258, 0.442], [0.195, 0.442]] },
    [0.230, 0.505, 0.082, 0.230],
    [0.220, 0.735, 0.115, 0.230],
  ], null, {
    cleanBodyFile: 'assets/derivatives/visual-repair-20261225/bodies/class-ranger-powder-clean.png',
    cleanBodySha256: '2347ea7a21e3ca532714bcaab63a462f31b32baf0afeb5a5b4cc4b6e2d00cef5',
    shinFeet: { left: [0.425, 0.996, 0.145], right: [0.715, 0.999, 0.145] },
    bootTallScale: 1.38,
  }),
  'class-ranger-mech-v2':            bodyMeta([0.588, 0.038], [0.39, 0.53], [0.80, 0.52], [0.606, 0.305], [0.482, 0.981, 0.25], [0.770, 0.997, 0.14], [0.646, 0.435]),
  // Warlock
  'class-warlock-ancient':           bodyMeta([0.552, 0.038], [0.09, 0.35], [0.86, 0.52], [0.495, 0.305], [0.420, 0.986, 0.25], [0.778, 0.999, 0.19], [0.555, 0.435], [[0, 0, 0.125, 0.325], [0, 0.382, 0.315, 0.115], [0, 0.497, 0.270, 0.115], [0, 0.612, 0.250, 0.125], [0, 0.737, 0.205, 0.265]]),
  'class-warlock-medieval':          bodyMeta([0.516, 0.038], [0.09, 0.35], [0.86, 0.52], [0.475, 0.305], [0.324, 0.981, 0.25], [0.737, 0.999, 0.22], [0.535, 0.435], [[0, 0, 0.130, 0.325], [0, 0.382, 0.15, 0.62]]),
  'class-warlock-standing-body':     bodyMeta([0.516, 0.038], [0.09, 0.35], [0.86, 0.52], [0.475, 0.305], [0.324, 0.981, 0.25], [0.737, 0.999, 0.22], [0.535, 0.435], [[0, 0, 0.130, 0.325], [0, 0.382, 0.15, 0.62]]),
  'class-warlock-powder':            bodyMeta([0.526, 0.038], [0.14, 0.53], [0.88, 0.52], [0.562, 0.305], [0.412, 0.974, 0.25], [0.799, 0.999, 0.19], [0.622, 0.435], [[0, 0.555, 0.220, 0.055], [0, 0.610, 0.205, 0.075], [0, 0.685, 0.255, 0.050], [0, 0.735, 0.275, 0.270]]),
  'class-warlock-mech-v2':           bodyMeta([0.565, 0.038], [0.07, 0.36], [0.88, 0.52], [0.501, 0.305], [0.429, 0.974, 0.25], [0.824, 0.986, 0.19], [0.561, 0.435], [
    [0, 0, 0.115, 0.335],
    { points: [[0, 0.395], [0.175, 0.395], [0.175, 0.820], [0.210, 0.820], [0.210, 1.005], [0, 1.005]] },
  ]),
  // Mage
  'class-mage-ancient':              bodyMeta([0.533, 0.044], [0.07, 0.345],[0.87, 0.52], [0.468, 0.305], [0.390, 0.998, 0.22], [0.710, 0.999, 0.22], [0.528, 0.435], [[0, 0, 0.095, 0.320], [0, 0.372, 0.095, 0.075], [0, 0.445, 0.145, 0.56]]),
  'class-mage-standing-body':        bodyMeta([0.533, 0.038], [0.07, 0.345],[0.87, 0.52], [0.468, 0.305], [0.390, 0.998, 0.22], [0.710, 0.999, 0.22], [0.528, 0.435], [[0, 0, 0.095, 0.320], [0, 0.372, 0.095, 0.075], [0, 0.445, 0.145, 0.56]]),
  'class-mage-medieval':             bodyMeta([0.533, 0.038], [0.07, 0.345],[0.87, 0.52], [0.468, 0.305], [0.390, 0.998, 0.22], [0.710, 0.999, 0.22], [0.528, 0.435], [[0, 0, 0.095, 0.320], [0, 0.372, 0.095, 0.075], [0, 0.445, 0.145, 0.56]]),
  'class-mage-powder':               bodyMeta([0.548, 0.038], [0.14, 0.54], [0.88, 0.52], [0.523, 0.305], [0.401, 0.997, 0.23], [0.745, 0.999, 0.22], [0.583, 0.435], [[0, 0.575, 0.210, 0.43]]),
  'class-mage-mech':                 bodyMeta([0.538, 0.038], [0.09, 0.39], [0.87, 0.51], [0.495, 0.275], [0.393, 0.997, 0.23], [0.727, 0.999, 0.22], [0.535, 0.425], [[0, 0, 0.130, 0.365], [0, 0.425, 0.155, 0.58]]),
  // Paladin
  'class-paladin-ancient':           bodyMeta([0.498, 0.054], [0.69, 0.52], [0.30, 0.52], [0.502, 0.305], [0.374, 0.973, 0.16], [0.646, 0.977, 0.17], [0.545, 0.435]),
  'class-paladin-medieval':          bodyMeta([0.516, 0.038], [0.85, 0.53], [0.16, 0.53], [0.490, 0.305], [0.281, 0.999, 0.22], [0.807, 0.986, 0.28], [0.550, 0.435], null, null, {
    weaponReplacedFile: 'assets/derivatives/visual-repair-20261227/bodies/class-paladin-medieval-nomace.png',
    weaponReplacedSha256: '086ae8cab84e75f5a872a4f4174f839a633f532e620d6cb0e9c12c9d4ac816ee',
    shinFeet: { left: [0.315, 0.999, 0.18], right: [0.730, 0.986, 0.19] },
    lowerStrapMask: [
      [0.375, 0.875, 0.080, 0.028],
      [0.605, 0.872, 0.068, 0.028],
    ],
  }),
  'class-paladin-standing-body':     bodyMeta([0.516, 0.038], [0.85, 0.53], [0.16, 0.53], [0.490, 0.305], [0.281, 0.999, 0.22], [0.807, 0.986, 0.28], [0.550, 0.435], null, null, {
    weaponReplacedFile: 'assets/derivatives/visual-repair-20261227/bodies/class-paladin-medieval-nomace.png',
    weaponReplacedSha256: '086ae8cab84e75f5a872a4f4174f839a633f532e620d6cb0e9c12c9d4ac816ee',
    shinFeet: { left: [0.315, 0.999, 0.18], right: [0.730, 0.986, 0.19] },
    lowerStrapMask: [
      [0.375, 0.875, 0.080, 0.028],
      [0.605, 0.872, 0.068, 0.028],
    ],
  }),
  'class-paladin-powder':            bodyMeta([0.533, 0.038], [0.85, 0.53], [0.16, 0.53], [0.520, 0.305], [0.331, 0.999, 0.20], [0.741, 0.985, 0.28], [0.580, 0.435]),
  'class-paladin-mech':              bodyMeta([0.494, 0.046], [0.70, 0.52], [0.29, 0.52], [0.488, 0.305], [0.332, 0.988, 0.145], [0.641, 0.982, 0.185], [0.535, 0.435]),
  // Barbarian
  'class-barbarian-ancient':         bodyMeta([0.536, 0.038], [0.88, 0.52], [0.15, 0.52], [0.537, 0.305], [0.344, 0.999, 0.225], [0.769, 0.994, 0.25], [0.597, 0.435]),
  'class-barbarian-standing-body':   bodyMeta([0.536, 0.038], [0.88, 0.52], [0.15, 0.52], [0.537, 0.305], [0.344, 0.999, 0.225], [0.769, 0.994, 0.25], [0.597, 0.435]),
  'class-barbarian-medieval':        bodyMeta([0.548, 0.038], [0.88, 0.52], [0.15, 0.52], [0.559, 0.305], [0.304, 0.999, 0.22], [0.843, 0.995, 0.24], [0.619, 0.435]),
  'class-barbarian-powder':          bodyMeta([0.550, 0.038], [0.88, 0.52], [0.15, 0.52], [0.539, 0.305], [0.342, 0.999, 0.22], [0.773, 0.995, 0.24], [0.599, 0.435]),
  'class-barbarian-mech':            bodyMeta([0.555, 0.038], [0.88, 0.52], [0.15, 0.52], [0.550, 0.305], [0.347, 0.999, 0.22], [0.780, 0.999, 0.24], [0.610, 0.435]),
  // Necromancer
  'class-necromancer-ancient':       bodyMeta([0.489, 0.038], [0.09, 0.36], [0.86, 0.52], [0.502, 0.305], [0.358, 0.995, 0.22], [0.684, 0.999, 0.19], [0.562, 0.435], [[0, 0, 0.130, 0.335], [0, 0.392, 0.185, 0.61]]),
  'class-necromancer-medieval':      bodyMeta([0.527, 0.038], [0.09, 0.36], [0.88, 0.52], [0.478, 0.305], [0.345, 0.996, 0.23], [0.774, 0.999, 0.22], [0.538, 0.435], [[0, 0, 0.135, 0.335], [0, 0.392, 0.165, 0.61]]),
  'class-necromancer-standing-body': bodyMeta([0.527, 0.038], [0.09, 0.36], [0.88, 0.52], [0.478, 0.305], [0.345, 0.996, 0.23], [0.774, 0.999, 0.22], [0.538, 0.435], [[0, 0, 0.135, 0.335], [0, 0.392, 0.165, 0.61]]),
  'class-necromancer-powder':        bodyMeta([0.518, 0.038], [0.13, 0.53], [0.88, 0.52], [0.511, 0.305], [0.348, 0.996, 0.25], [0.762, 0.999, 0.24], [0.571, 0.435], [[0, 0.565, 0.165, 0.44]]),
  'class-necromancer-mech':          bodyMeta([0.576, 0.039], [0.125, 0.445], [0.88, 0.52], [0.496, 0.305], [0.434, 0.999, 0.23], [0.791, 0.999, 0.23], [0.556, 0.435], [
    [0, 0.315, 0.180, 0.042],
    [0, 0.357, 0.145, 0.060],
    [0, 0.475, 0.215, 0.420],
    [0, 0.895, 0.255, 0.105],
  ], null, {
    cleanBodyFile: 'assets/derivatives/visual-repair-20261225/bodies/class-necromancer-mech-clean.png',
    cleanBodySha256: '4af0e61823aa56884c3320c73542e51a4f5142c64613844ba3bb96e745467280',
    shinFeet: { left: [0.434, 0.999, 0.145], right: [0.791, 0.999, 0.145] },
  }),
  // Healer
  'class-healer-ancient':            bodyMeta([0.545, 0.038], [0.91, 0.37], [0.30, 0.53], [0.617, 0.305], [0.413, 0.999, 0.15], [0.677, 0.999, 0.25], [0.657, 0.435],
    [[0.89, 0, 0.12, 0.335], [0.89, 0.405, 0.12, 0.065], [0.855, 0.47, 0.15, 0.25], [0.840, 0.72, 0.17, 0.285]],
    [{ points: [[0, 0.520], [0.232, 0.520], [0.245, 0.555], [0.295, 0.560], [0.298, 0.755], [0.276, 0.788], [0, 0.788]] }],
  ),
  'class-healer-standing-body':      bodyMeta([0.545, 0.038], [0.91, 0.37], [0.30, 0.53], [0.617, 0.305], [0.413, 0.999, 0.15], [0.677, 0.999, 0.25], [0.657, 0.435],
    [[0.89, 0, 0.12, 0.335], [0.89, 0.405, 0.12, 0.065], [0.855, 0.47, 0.15, 0.25], [0.840, 0.72, 0.17, 0.285]],
    [{ points: [[0, 0.520], [0.232, 0.520], [0.245, 0.555], [0.295, 0.560], [0.298, 0.755], [0.276, 0.788], [0, 0.788]] }],
  ),
  'class-healer-medieval-v2':        bodyMeta([0.550, 0.038], [0.91, 0.37], [0.30, 0.53], [0.616, 0.305], [0.400, 0.999, 0.15], [0.720, 0.998, 0.25], [0.656, 0.435],
    [[0.89, 0, 0.12, 0.335], [0.89, 0.405, 0.12, 0.065], [0.855, 0.47, 0.15, 0.25], [0.840, 0.72, 0.17, 0.285]],
    [{ points: [[0, 0.520], [0.232, 0.520], [0.245, 0.555], [0.295, 0.560], [0.298, 0.755], [0.276, 0.788], [0, 0.788]] }],
  ),
  'class-healer-powder':             bodyMeta([0.545, 0.038], [0.28, 0.53], [0.79, 0.53], [0.549, 0.305], [0.439, 0.998, 0.16], [0.683, 0.999, 0.17], [0.589, 0.435], [[0.22, 0.565, 0.095, 0.44]]),
  'class-healer-mech':               bodyMeta([0.591, 0.039], [0.915, 0.485], [0.27, 0.50], [0.595, 0.265], [0.417, 0.998, 0.165], [0.775, 0.999, 0.235], [0.595, 0.425],
    [[0.885, 0.515, 0.122, 0.490]],
    [{ points: [[0, 0.525], [0.245, 0.525], [0.252, 0.555], [0.366, 0.560], [0.372, 0.785], [0, 0.785]] }],
    {
      offhandReplacedFile: 'assets/derivatives/visual-repair-20261221/bodies/class-healer-mech-nooffhand.png',
      offhandReplacedSha256: '92966f2bbb876e09e393216bde6913b8de61b3fcbc394f27b685a5a9a245db70',
      shinFeet: { left: [0.439, 0.998, 0.165], right: [0.732, 0.999, 0.235] },
    },
  ),
};

export function bodyJoints(body, classId = null) {
  const meta = body?.id && BODY_META[body.id];
  const base = meta?.joints
    || body?.joints
    || (classId && heroBodies.bodies?.[classId]?.joints)
    || null;
  if (!base) return WORN_ANCHORS;
  return {
    helm: base.head || WORN_ANCHORS.helm,
    weapon: base.hand || WORN_ANCHORS.weapon,
    offhand: base.offhand || WORN_ANCHORS.offhand,
    armor: base.torso || WORN_ANCHORS.armor,
    boots: base.boots || WORN_ANCHORS.boots,
    accessory: base.accessory || WORN_ANCHORS.accessory,
    ...(meta?.bootFeet ? { bootFeet: meta.bootFeet } : {}),
    ...(meta?.shinFeet ? { shinFeet: meta.shinFeet } : {}),
  };
}

export function bodyHasHeldWeapon(body) {
  return /\b(?:longsword|sword|staff|bow|rifle|carbine|club|cane|pistol|blade)\b/i.test(body?.depictedKitEvidence || '');
}

// Fits the body so its feet rest on `footY` and its height is at most `height` world px,
// then applies the CSS cap from the contract. Returns the drawn box or null.
export function fitBody(body, footX, footY, height, cssScale) {
  if (!body) return null;
  const fitted = visibleBox({ width: body.width, height: body.height, maxVisibleCssPx: body.maxVisibleCssPx || heroBodies.maxVisibleCssPx }, height, cssScale);
  const x = footX - body.foot[0] * fitted.width;
  const y = footY - body.foot[1] * fitted.height;
  return { x, y, width: fitted.width, height: fitted.height, cssHeight: fitted.cssHeight };
}

function paintBackdrop(world, element, stage, shadow = null) {
  const defs = element('defs', {});
  const wall = element('linearGradient', { id: 'hero-wall', x1: 0, y1: 0, x2: 0, y2: 1 });
  wall.append(element('stop', { offset: '0', 'stop-color': '#1d1a17' }), element('stop', { offset: '0.55', 'stop-color': '#2c2622' }), element('stop', { offset: '1', 'stop-color': '#3a302a' }));
  const glow = element('radialGradient', { id: 'hero-glow', cx: '0.5', cy: '0.45', r: '0.55' });
  glow.append(element('stop', { offset: '0', 'stop-color': '#c9a35b', 'stop-opacity': '0.28' }), element('stop', { offset: '1', 'stop-color': '#c9a35b', 'stop-opacity': '0' }));
  defs.append(wall, glow);
  world.append(defs);
  world.append(element('rect', { x: -260, y: -40, width: 1896, height: 848, fill: 'url(#hero-wall)', 'data-backdrop': 'native-svg-room' }));
  world.append(element('image', { href: 'assets/derivatives/mock-led-20261016/chambers/chamber-armory.png', x: -260, y: -40, width: 1896, height: 848, preserveAspectRatio: 'xMidYMid slice', opacity: 0.96, 'data-chamber-art': 'chamber-armory' }));
  world.append(element('path', { d: 'M0,0 H1376 V768 H0 Z', fill: 'url(#hero-glow)', 'pointer-events': 'none' }));
  const sx = shadow?.cx ?? stage.figure.x;
  const sy = shadow?.cy ?? stage.ground.y;
  world.append(element('ellipse', { cx: sx, cy: sy, rx: 420, ry: 300, fill: 'url(#hero-glow)' }));
  world.append(element('ellipse', { cx: sx, cy: sy + 4, rx: 168, ry: 24, fill: 'rgba(216, 177, 90, 0.16)', stroke: 'rgba(216, 177, 90, 0.52)', 'stroke-width': 2 }));
  world.append(element('ellipse', { cx: sx, cy: sy + 2, rx: 150, ry: 18, fill: '#00000088', 'data-ground': 'shadow' }));
}

function paintPortrait(world, element, ctx, stage, classId, portrait, reason) {
  const box = stage.card;
  const side = Math.min(box.width, box.height - 120);
  const group = element('g', {
    'data-actor': classId,
    'data-clip': 'idle',
    'data-presentation': 'portrait-card',
    'data-articulation': 'card-bounded',
    'data-body-reason': reason,
    'data-card-box': `${box.x},${box.y},${box.width},${box.height}`,
  });
  group.append(element('rect', { x: box.x + (box.width - side) / 2 - 10, y: box.y + 50, width: side + 20, height: side + 20, rx: 8, fill: '#1c2428', stroke: '#c9a35b', 'stroke-width': 3, 'data-ground': 'plinth' }));
  if (portrait) {
    group.append(element('image', { href: portrait.file, x: box.x + (box.width - side) / 2, y: box.y + 60, width: side, height: side, 'data-card-era': portrait.era, 'data-card-status': 'bounded-card' }));
  }
  world.append(group);
}

// Equipped items only. A Compare selection stays in the bag and is not a worn mark.
export function wornMarks(state) {
  const body = heroBody(state?.hero?.class, state?.age);
  const joints = bodyJoints(body, state?.hero?.class);
  const items = wornPayload(state).items;
  return Object.keys(WORN_ANCHORS).map(slot => {
    const item = items[slot] || null;
    const attached = isWearLayerSupported(slot, item?.wearLayer);
    return {
      slot,
      worn: Boolean(item),
      id: item?.id || '',
      bonus: item?.bonus || '',
      socketIcon: item?.icon || '',
      iconId: item?.iconId || '',
      appearance: attached ? 'attached-asset' : item ? 'socket-only' : 'empty',
      appearanceFile: attached ? item.wearLayer.file : '',
      anchor: attached ? (item.wearLayer.anchor || joints[slot] || WORN_ANCHORS[slot]) : null,
    };
  });
}

export function heroKitCaption(state) {
  const body = heroBody(state?.hero?.class, state?.age);
  const era = kitEra(state?.age);
  const worn = wornMarks(state).filter(mark => mark.worn);
  const attached = worn.filter(mark => mark.appearance === 'attached-asset');
  const socketOnly = worn.filter(mark => mark.appearance === 'socket-only');
  const wornLine = attached.length || socketOnly.length
    ? [
      attached.length ? 'Attached ' + attached.map(mark => mark.slot).join(', ') + '.' : '',
      socketOnly.length ? 'Equipped ' + socketOnly.map(mark => mark.slot).join(', ') + ' remain represented in their slots.' : '',
    ].filter(Boolean).join(' ')
    : 'Empty slots stay empty.';
  if (!body) return 'No standing body exists for this class. The portrait card stands in.';
  if (bodyMatchesKit(body, state?.age)) return `Standing plate is the ${era} kit. ${wornLine}`;
  if (body.depictedKitEra) return `This plate is ${body.depictedKitEra} kit. It is not the ${era} kit. ${wornLine}`;
  return 'The era of this standing plate is unverified. It is not proof of worn gear.';
}

export function wornPayload(state) {
  const items = {};
  const classId = state?.hero?.class;
  const body = heroBody(classId, state?.age);
  const joints = bodyJoints(body, classId);
  const bodyAspect = (body?.width && body?.height) ? body.width / body.height : 0.433;
  const bodyMetaRef = body?.id ? BODY_META[body.id] : null;
  const normW = 0.433 / bodyAspect;
  for (const slot of ['helm', 'weapon', 'offhand', 'armor', 'boots', 'accessory']) {
    const item = state?.hero?.equip?.[slot];
    if (!item) continue;
    const bonus = item.kind === 'gear' ? gearBonus(item) : {};
    const icon = selectGearIcon(gearIcons.icons, slot, item);
    let wearLayer = wornGearArt(item, classId);
    if (wearLayer) {
      if (slot === 'weapon') {
        const handX = joints.weapon?.[0] ?? 0.5;
        wearLayer = {
          ...wearLayer,
          fit: { w: Math.min(1.45, 0.56 * normW), h: 0.30 },
          rotate: handX < 0.5 ? 8 : 82,
        };
      } else if (wearLayer.fit) {
        wearLayer = {
          ...wearLayer,
          fit: {
            w: Math.min(1.45, wearLayer.fit.w * normW * (slot === 'boots' && bodyMetaRef?.bootTallScale ? 1.12 : 1)),
            h: wearLayer.fit.h * (slot === 'boots' && bodyMetaRef?.bootTallScale ? bodyMetaRef.bootTallScale : 1),
          },
        };
      }
    }
    items[slot] = {
      id: item.id || slot,
      age: Number.isInteger(item.age) ? item.age : undefined,
      bonus: Object.entries(bonus).map(([key, amount]) => `${key}+${amount}`).join(','),
      icon: icon?.file || '',
      iconId: icon?.id || '',
      wearLayer,
    };
  }
  return { items };
}

function paintEquippedSockets(group, element, state, fitted, body) {
  const anchors = bodyJoints(body, state?.hero?.class);
  const footY = fitted.y + fitted.height * (body?.foot?.[1] ?? 1);
  paintWornSlots(group, element, wornPayload(state), fitted, { anchors, footY });
}

function appendMaskShapes(mask, shapes, fitted, element) {
  for (const shape of shapes) {
    if (Array.isArray(shape)) {
      const [rx, ry, rw, rh] = shape;
      mask.append(element('rect', {
        x: fitted.x + fitted.width * rx,
        y: fitted.y + fitted.height * ry,
        width: fitted.width * rw,
        height: fitted.height * rh + (ry + rh >= 0.99 ? 4 : 0),
        fill: '#000000',
      }));
    } else if (Array.isArray(shape?.points)) {
      const pts = shape.points
        .map(([px, py]) => `${fitted.x + fitted.width * px},${fitted.y + fitted.height * py}`)
        .join(' ');
      mask.append(element('polygon', { points: pts, fill: '#000000' }));
    } else if (typeof shape?.d === 'string') {
      mask.append(element('path', {
        d: shape.d,
        transform: `translate(${fitted.x} ${fitted.y}) scale(${fitted.width} ${fitted.height})`,
        fill: '#000000',
      }));
    }
  }
}

// Slot cards, class cards and copy live in the CSS overlay. The world keeps the figure and the room.
export function drawHeroRoom(world, element, ctx) {
  const stage = heroStage();
  if (ctx.inventoryMode) {
    stage.figure.x = 420;
    stage.card.x = 180;
  } else if (ctx.panelOpen) {
    stage.figure.x = 470;
    stage.card.x = 230;
  }
  const state = ctx.state;
  world.setAttribute('data-screen', 'hero-room');
  const classId = state.hero.class;
  const body = heroBody(classId, state.age);
  const portrait = ctx.portraitCard(classId, state.age) || ctx.pendingPortrait(classId, state.age);
  const kitMatches = body && bodyMatchesKit(body, state.age);
  const compactHeadroom = !ctx.classOpen && (ctx.cssScale || 1) < 0.65;
  const groundY = compactHeadroom ? stage.ground.y + 16 : stage.ground.y;
  const maxBodyH = compactHeadroom ? stage.card.height - 64 : stage.card.height;
  const fitted = body ? fitBody(body, stage.figure.x, groundY, maxBodyH, ctx.cssScale) : null;
  const meta = body?.id ? BODY_META[body.id] : null;
  const shadow = fitted && meta?.bootFeet?.left && meta?.bootFeet?.right
    ? {
        cx: fitted.x + fitted.width * ((meta.bootFeet.left[0] + meta.bootFeet.right[0]) / 2),
        cy: fitted.y + fitted.height * Math.min(1, Math.max(meta.bootFeet.left[1], meta.bootFeet.right[1])),
      }
    : { cx: stage.figure.x, cy: groundY };
  paintBackdrop(world, element, stage, shadow);
  if (body) {
    const matchStatus = kitMatches ? '1' : body.depictedKitEra ? 'mismatch' : 'unverified';
    const reason = kitMatches ? '' : body.depictedKitEra ? 'kit-era-mismatch' : 'unverified';
    const props = (body.assembly?.classFocusProps || []).join(',');
    const worn = wornPayload(state);
    const hasWornWeapon = isWearLayerSupported('weapon', worn.items?.weapon?.wearLayer);
    const hasWornOffhand = isWearLayerSupported('offhand', worn.items?.offhand?.wearLayer);
    const hasWornBoots = isWearLayerSupported('boots', worn.items?.boots?.wearLayer);
    const useWeaponReplacedFile = hasWornWeapon && Boolean(meta?.weaponReplacedFile);
    const useOffhandReplacedFile = hasWornOffhand && Boolean(meta?.offhandReplacedFile);
    const activeBodyFile = useOffhandReplacedFile
      ? meta.offhandReplacedFile
      : useWeaponReplacedFile
        ? meta.weaponReplacedFile
        : (meta?.cleanBodyFile || body.file);
    const activeBodySha = useOffhandReplacedFile
      ? (meta.offhandReplacedSha256 || body.sha256)
      : useWeaponReplacedFile
        ? (meta.weaponReplacedSha256 || body.sha256)
        : (meta?.cleanBodySha256 || body.sha256);
    const weaponMaskShapes = hasWornWeapon && !useWeaponReplacedFile && meta?.weaponMask?.length ? meta.weaponMask : null;
    const offhandMaskShapes = hasWornOffhand && !useOffhandReplacedFile && meta?.offhandMask?.length ? meta.offhandMask : null;
    const maskBoots = hasWornBoots && meta?.bootFeet?.left && meta?.bootFeet?.right;
    const replacedProps = [
      (weaponMaskShapes || useWeaponReplacedFile) ? 'weapon' : '',
      (offhandMaskShapes || useOffhandReplacedFile) ? 'offhand' : '',
    ].filter(Boolean);
    const groupAttrs = { 'data-actor': classId, 'data-clip': 'idle', 'data-presentation': 'standing-body', 'data-articulation': 'static-standing', 'data-kit-match': matchStatus, 'data-body-reason': reason, 'data-class-focus': props, 'data-card-box': `${stage.card.x},${stage.card.y},${stage.card.width},${stage.card.height}` };
    if (replacedProps.length) groupAttrs['data-prop-replaced'] = replacedProps.join(',');
    const group = element('g', groupAttrs);
    const bodyImgAttrs = { href: activeBodyFile, x: fitted.x, y: fitted.y, width: fitted.width, height: fitted.height, 'data-body': body.id, 'data-body-sha256': activeBodySha, 'data-depicted-kit': body.depictedKitEra || 'unverified', 'data-visible-css-height': String(Math.round(fitted.cssHeight)) };
    if (weaponMaskShapes || offhandMaskShapes || maskBoots) {
      const maskId = 'hero-active-body-mask';
      const defs = element('defs', {});
      const mask = element('mask', { id: maskId });
      mask.append(
        element('rect', { x: fitted.x - 4, y: fitted.y - 4, width: fitted.width + 8, height: fitted.height + 8, fill: '#ffffff' }),
      );
      if (weaponMaskShapes) appendMaskShapes(mask, weaponMaskShapes, fitted, element);
      if (offhandMaskShapes) appendMaskShapes(mask, offhandMaskShapes, fitted, element);
      if (maskBoots) {
        const legFeet = meta.shinFeet || meta.bootFeet;
        const [lx] = legFeet.left;
        const [rx] = legFeet.right;
        const midX = fitted.x + fitted.width * ((lx + rx) / 2);
        const halfGap = Math.max(1, fitted.width * 0.006);
        const bodyId = String(body?.id || '');
        const isPowderOrMech = /-(powder|mech)/.test(bodyId);
        const widthFactor = isPowderOrMech ? 1.48 : 1.24;
        const maxWidthFrac = isPowderOrMech ? 0.42 : 0.32;
        const footY = fitted.y + fitted.height * (body?.foot?.[1] ?? 1);
        const bootRects = computeBootOverlayRects(worn.items?.boots?.wearLayer, fitted, bodyJoints(body, classId), footY);
        const bottomY = fitted.y + fitted.height * 1.02 + 4;
        for (const rect of bootRects) {
          // Preserve original leg pixels all the way down into the boot cuff.
          // Narrow upper mask tucks inside the cuff; lower mask covers original shoes to the sole.
          const cuffFrac = Number.isFinite(worn.items?.boots?.wearLayer?.cuffTopFrac)
            ? worn.items.boots.wearLayer.cuffTopFrac
            : 0.08;
          const rawCuffTop = rect.y + rect.height * cuffFrac;
          const cuffTop = bodyId === 'class-necromancer-mech'
            ? Math.max(rawCuffTop, fitted.y + fitted.height * 0.892)
            : rawCuffTop;
          const ankleY = rect.y + rect.height * Math.max(0.36, cuffFrac + 0.08);
          const rawShoeW = Math.max(rect.width * 1.04, fitted.width * Math.min(maxWidthFrac, rect.footFw * widthFactor));
          let sx0 = rect.cx - rawShoeW / 2;
          let sx1 = rect.cx + rawShoeW / 2;
          if (rect.side === 'left') {
            sx0 = Math.min(sx0, fitted.x - 4);
            sx1 = Math.min(sx1, midX - halfGap);
          } else {
            sx0 = Math.max(sx0, midX + halfGap);
            sx1 = Math.max(sx1, fitted.x + fitted.width + 4);
          }
          const cuffW = Math.max(rect.width * 0.80, rawShoeW * 0.90);
          let cx0 = rect.cx - cuffW / 2;
          let cx1 = rect.cx + cuffW / 2;
          if (rect.side === 'left') cx1 = Math.min(cx1, midX - halfGap);
          else cx0 = Math.max(cx0, midX + halfGap);
          const pts = [
            `${cx0.toFixed(2)},${cuffTop.toFixed(2)}`,
            `${cx1.toFixed(2)},${cuffTop.toFixed(2)}`,
            `${sx1.toFixed(2)},${ankleY.toFixed(2)}`,
            `${sx1.toFixed(2)},${bottomY.toFixed(2)}`,
            `${sx0.toFixed(2)},${bottomY.toFixed(2)}`,
            `${sx0.toFixed(2)},${ankleY.toFixed(2)}`,
          ].join(' ');
          mask.append(element('polygon', {
            points: pts,
            fill: '#000000',
            'data-boot-mask': rect.side,
            'data-boot-mask-cuff-y': String(Math.round(cuffTop)),
          }));
        }
        if (meta?.lowerStrapMask?.length) {
          appendMaskShapes(mask, meta.lowerStrapMask, fitted, element);
        }
        if (bodyId === 'class-necromancer-mech') {
          // Occlude the lower boot shaft remnants cleanly below the coat hem (y >= 0.892)
          // while leaving the full coat hem crisp and horizontal.
          mask.append(element('rect', {
            x: fitted.x + fitted.width * 0.25,
            y: fitted.y + fitted.height * 0.892,
            width: fitted.width * 0.72,
            height: fitted.height * 0.130,
            fill: '#000000',
          }));
        }
      }
      defs.append(mask);
      group.append(defs);
      bodyImgAttrs.mask = `url(#${maskId})`;
    }
    group.append(element('image', bodyImgAttrs));
    paintEquippedSockets(group, element, state, fitted, body);
    world.append(group);
  } else {
    paintPortrait(world, element, ctx, stage, classId, portrait, 'no-standing-body');
  }
  return stage;
}
