/**
 * Ages of Dominion - Painted Game UI Icon Catalog & Helpers
 * Explicit static literal map required by scripts/asset-dependencies.mjs for 100% build closure.
 */

import { resolveAssetUrl } from './asset-url.js';

export const GAME_UI_ICON_FILES = Object.freeze({
  // Left Primary Nav Rail
  'nav-kingdom': 'assets/derivatives/game-ui-icons-20261209/nav-kingdom.webp',
  'nav-adventure': 'assets/derivatives/game-ui-icons-20261209/nav-adventure.webp',
  'nav-hero': 'assets/derivatives/game-ui-icons-20261209/nav-hero.webp',
  'nav-army': 'assets/derivatives/game-ui-icons-20261209/nav-army.webp',
  'nav-war': 'assets/derivatives/game-ui-icons-20261209/nav-war.webp',

  // Header & Navigation
  'ui-menu': 'assets/derivatives/game-ui-icons-20261209/ui-menu.webp',
  'ui-save': 'assets/derivatives/game-ui-icons-20261209/ui-save.webp',
  'ui-back': 'assets/derivatives/game-ui-icons-20261209/ui-back.webp',

  // Adventure Radial Dial & Camera
  'ui-quests': 'assets/derivatives/game-ui-icons-20261209/ui-quests.webp',
  'ui-bag': 'assets/derivatives/game-ui-icons-20261209/ui-bag.webp',
  'ui-camp': 'assets/derivatives/game-ui-icons-20261209/ui-camp.webp',
  'ui-diplomacy': 'assets/derivatives/game-ui-icons-20261209/ui-diplomacy.webp',
  'ui-places': 'assets/derivatives/game-ui-icons-20261209/ui-places.webp',
  'ui-end-day': 'assets/derivatives/game-ui-icons-20261209/ui-end-day.webp',
  'ui-zoom-in': 'assets/derivatives/game-ui-icons-20261209/ui-zoom-in.webp',
  'ui-zoom-out': 'assets/derivatives/game-ui-icons-20261209/ui-zoom-out.webp',
  'ui-center-hero': 'assets/derivatives/game-ui-icons-20261209/ui-center-hero.webp',

  // UI Actions & Screens
  'ui-build': 'assets/derivatives/game-ui-icons-20261209/ui-build.webp',
  'ui-forge': 'assets/derivatives/game-ui-icons-20261209/ui-forge.webp',
  'ui-market': 'assets/derivatives/game-ui-icons-20261209/ui-market.webp',
  'ui-story': 'assets/derivatives/game-ui-icons-20261209/ui-story.webp',
  'ui-settings': 'assets/derivatives/game-ui-icons-20261209/ui-settings.webp',
  'ui-help': 'assets/derivatives/game-ui-icons-20261209/ui-help.webp',
  'ui-defense': 'assets/derivatives/game-ui-icons-20261209/ui-defense.webp',
  'ui-auto': 'assets/derivatives/game-ui-icons-20261209/ui-auto.webp',
  'ui-step': 'assets/derivatives/game-ui-icons-20261209/ui-step.webp',
  'ui-check': 'assets/derivatives/game-ui-icons-20261209/ui-check.webp',
  'ui-equip': 'assets/derivatives/game-ui-icons-20261209/ui-equip.webp',
  'ui-unequip': 'assets/derivatives/game-ui-icons-20261209/ui-unequip.webp',
  'ui-pause': 'assets/derivatives/game-ui-icons-20261209/ui-pause.webp',
  'ui-play': 'assets/derivatives/game-ui-icons-20261209/ui-play.webp',
  'ui-speed': 'assets/derivatives/game-ui-icons-20261209/ui-speed.webp',
  'ui-blast': 'assets/derivatives/game-ui-icons-20261209/ui-blast.webp',

  // Equipment Empty-Slot Icons
  'slot-helm': 'assets/derivatives/game-ui-icons-20261209/slot-helm.webp',
  'slot-weapon': 'assets/derivatives/game-ui-icons-20261209/slot-weapon.webp',
  'slot-offhand': 'assets/derivatives/game-ui-icons-20261209/slot-offhand.webp',
  'slot-armor': 'assets/derivatives/game-ui-icons-20261209/slot-armor.webp',
  'slot-boots': 'assets/derivatives/game-ui-icons-20261209/slot-boots.webp',
  'slot-accessory': 'assets/derivatives/game-ui-icons-20261209/slot-accessory.webp',

  // Directional Arrow
  'ui-dir-arrow': 'assets/derivatives/game-ui-icons-20261209/ui-dir-arrow.webp',

  // Home Brand Crest (owner-approved 3D forged-gold & dark-obsidian compass-crown)
  'brand-crest': 'assets/derivatives/game-ui-icons-20261209/brand-crest.webp',

});

// Hero Hall V5 carved-stone mastery and spell medallions
export const HERO_MEDALLION_FILES = Object.freeze({
  'skill-offense': 'assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-offense.webp',
  'skill-archery': 'assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-archery.webp',
  'skill-armorer': 'assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-armorer.webp',
  'skill-wisdom': 'assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-wisdom.webp',
  'skill-leadership': 'assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-leadership.webp',
  'skill-luck': 'assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-luck.webp',
  'skill-tactics': 'assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-tactics.webp',
  'skill-logistics': 'assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-logistics.webp',
  'skill-firstaid': 'assets/derivatives/hero-hall-v5-20261228/icons/skills/skill-firstaid.webp',
  'spell-arrow': 'assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-arrow.webp',
  'spell-bless': 'assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-bless.webp',
  'spell-haste': 'assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-haste.webp',
  'spell-cure': 'assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-cure.webp',
  'spell-slow': 'assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-slow.webp',
  'spell-bolt': 'assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-bolt.webp',
  'spell-fireball': 'assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-fireball.webp',
  'spell-resurrect': 'assets/derivatives/hero-hall-v5-20261228/icons/spells/spell-resurrect.webp',
});

/**
 * Returns an HTML string for a painted game UI icon medallion.
 * @param {string} id - A game UI or Hero medallion key
 * @param {string} [extraClass=''] - Optional additional CSS class(es)
 * @returns {string}
 */
export function gameIcon(id, extraClass = '') {
  const file = GAME_UI_ICON_FILES[id] ?? HERO_MEDALLION_FILES[id];
  if (!file) {
    console.warn(`[gameIcon] Unknown icon id: ${id}`);
    return '';
  }
  const cls = extraClass ? `game-ui-icon ${extraClass}` : 'game-ui-icon';
  const resolved = resolveAssetUrl(file);
  return `<img class="${cls}" data-icon-id="${id}" src="${resolved}" alt="" aria-hidden="true" draggable="false">`;
}

/**
 * Returns an HTMLImageElement for a painted game UI icon medallion.
 * @param {string} id - A game UI or Hero medallion key
 * @param {string} [extraClass=''] - Optional additional CSS class(es)
 * @returns {HTMLImageElement}
 */
export function gameIconElement(id, extraClass = '') {
  const file = GAME_UI_ICON_FILES[id] ?? HERO_MEDALLION_FILES[id];
  const img = document.createElement('img');
  img.className = extraClass ? `game-ui-icon ${extraClass}` : 'game-ui-icon';
  img.dataset.iconId = id;
  img.src = file ? resolveAssetUrl(file) : '';
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.setAttribute('draggable', 'false');
  return img;
}

