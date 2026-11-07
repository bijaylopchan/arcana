import { randomInt } from "node:crypto";

export const DECK_SIZE = 78;

export type DrawnSlot = {
  position: number; // 1-based spread position (1 = first card tapped)
  deckIndex: number; // which face-down slot was tapped (0-77)
  cardId: number; // which card was actually there (0-77)
  reversed: boolean;
};

/** A fresh, ordered deck of card ids 0-77. */
export function createDeck(): number[] {
  return Array.from({ length: DECK_SIZE }, (_, i) => i);
}

/**
 * Fisher-Yates shuffle using Node's crypto.randomInt, which draws secure
 * random numbers and avoids modulo bias (it uses rejection sampling).
 * Returns a NEW array; the input is never changed.
 */
export function secureShuffle<T>(cards: readonly T[]): T[] {
  const deck = [...cards];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(i + 1); // 0..i, inclusive
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Cutting the deck: the top part moves under the bottom part. */
export function cutDeck<T>(deck: readonly T[], cutIndex: number): T[] {
  if (!Number.isInteger(cutIndex) || cutIndex < 1 || cutIndex > deck.length - 1) {
    throw new Error(`Cut must be a whole number between 1 and ${deck.length - 1}`);
  }
  return [...deck.slice(cutIndex), ...deck.slice(0, cutIndex)];
}

/** Each card gets its own independent 50/50 orientation. */
export function randomOrientation(): boolean {
  return randomInt(2) === 1;
}

/**
 * Locks a selection. `slots` are the face-down positions the user tapped, in
 * the order they tapped them. Throws if the selection is not valid.
 * Orientation is decided here, once, and only if reversals are enabled.
 */
export function drawCards(
  deck: readonly number[],
  slots: readonly number[],
  spreadSize: number,
  reversalsEnabled: boolean,
): DrawnSlot[] {
  if (deck.length !== DECK_SIZE) throw new Error("Deck must contain 78 cards");
  if (new Set(deck).size !== DECK_SIZE) throw new Error("Deck contains duplicate cards");
  if (slots.length !== spreadSize) throw new Error(`Select exactly ${spreadSize} card(s)`);

  const seen = new Set<number>();
  for (const slot of slots) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= deck.length) {
      throw new Error(`Slot ${slot} is not a valid card position`);
    }
    if (seen.has(slot)) throw new Error(`Slot ${slot} was selected twice`);
    seen.add(slot);
  }

  return slots.map((slot, i) => ({
    position: i + 1,
    deckIndex: slot,
    cardId: deck[slot],
    reversed: reversalsEnabled ? randomOrientation() : false,
  }));
}