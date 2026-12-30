import cards from '../data/portrait-cards.json' with { type: 'json' };
import { kitEra } from './hero-room.js';

export function portraitCard(classId, age) {
  const era = kitEra(age);
  const card = cards.eras?.[classId]?.[era] || cards.cards?.[classId] || null;
  if (!card || age < (card.minAge ?? 0)) return null;
  return card;
}

export function pendingPortrait(classId, age) {
  if (portraitCard(classId, age)) return null;
  const pending = cards.pending?.[classId];
  if (!pending || pending.status !== 'PENDING_CARD_REVIEW') return null;
  if (age >= (cards.cards[classId]?.minAge ?? 99)) return null;
  return pending;
}

export function portraitRejected() {
  return cards.rejected;
}

export { cards };
