import { test } from "node:test";
import assert from "node:assert/strict";
import { createDeck, secureShuffle, cutDeck, drawCards, randomOrientation, DECK_SIZE } from "./shuffle.js";

const sorted = (a: number[]) => [...a].sort((x, y) => x - y);

test("a new deck has 78 unique cards, ids 0-77", () => {
  const deck = createDeck();
  assert.equal(deck.length, 78);
  assert.deepEqual(sorted(deck), [...Array(78).keys()]);
});

test("a shuffled deck contains all 78 cards exactly once", () => {
  for (let n = 0; n < 200; n++) {
    assert.deepEqual(sorted(secureShuffle(createDeck())), [...Array(78).keys()]);
  }
});

test("shuffling does not change the original deck", () => {
  const deck = createDeck();
  const copy = [...deck];
  secureShuffle(deck);
  assert.deepEqual(deck, copy);
});

test("repeated shuffles produce different orders", () => {
  const seen = new Set<string>();
  for (let n = 0; n < 1000; n++) seen.add(secureShuffle(createDeck()).join(","));
  assert.equal(seen.size, 1000);
});

test("shuffle is unbiased: all 6 orders of 3 items are about equally likely", () => {
  const runs = 60000;
  const counts = new Map<string, number>();
  for (let n = 0; n < runs; n++) {
    const key = secureShuffle([1, 2, 3]).join("");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  assert.equal(counts.size, 6);
  const expected = runs / 6;
  for (const [order, count] of counts) {
    assert.ok(Math.abs(count - expected) < expected * 0.06, `order ${order} appeared ${count} times (expected ~${expected})`);
  }
});

test("shuffle is unbiased: card 0 lands in every position about equally often", () => {
  const runs = 78000;
  const landed = new Array(78).fill(0);
  for (let n = 0; n < runs; n++) landed[secureShuffle(createDeck()).indexOf(0)]++;
  const expected = runs / 78;
  landed.forEach((count, pos) => {
    assert.ok(Math.abs(count - expected) < expected * 0.2, `card 0 landed at position ${pos} ${count} times (expected ~${expected})`);
  });
});

test("cutting keeps every card and rotates the deck", () => {
  const deck = createDeck();
  const cut = cutDeck(deck, 30);
  assert.deepEqual(sorted(cut), sorted(deck));
  assert.equal(cut[0], 30);
  assert.equal(cut[77], 29);
});

test("invalid cuts are rejected", () => {
  for (const bad of [0, 78, -1, 2.5, NaN]) assert.throws(() => cutDeck(createDeck(), bad));
});

test("a draw never contains duplicate cards", () => {
  for (let n = 0; n < 500; n++) {
    const deck = secureShuffle(createDeck());
    const drawn = drawCards(deck, [7, 23, 41], 3, true);
    assert.equal(new Set(drawn.map((d) => d.cardId)).size, 3);
  }
});

test("a draw returns the card that was actually at each tapped slot", () => {
  const deck = secureShuffle(createDeck());
  const drawn = drawCards(deck, [7, 23, 41], 3, false);
  assert.deepEqual(drawn.map((d) => d.cardId), [deck[7], deck[23], deck[41]]);
  assert.deepEqual(drawn.map((d) => d.position), [1, 2, 3]);
});

test("with reversals disabled, no card is reversed", () => {
  for (let n = 0; n < 200; n++) {
    const drawn = drawCards(secureShuffle(createDeck()), [0, 1, 2], 3, false);
    assert.ok(drawn.every((d) => d.reversed === false));
  }
});

test("with reversals enabled, about half the cards are reversed", () => {
  const runs = 10000;
  let reversed = 0;
  for (let n = 0; n < runs; n++) if (randomOrientation()) reversed++;
  assert.ok(Math.abs(reversed - runs / 2) < 400, `reversed ${reversed} of ${runs}`);
});

test("orientations are independent per card", () => {
  const combos = new Set<string>();
  for (let n = 0; n < 500; n++) {
    combos.add(drawCards(createDeck(), [0, 1, 2], 3, true).map((d) => d.reversed).join());
  }
  assert.equal(combos.size, 8); // all 8 upright/reversed combinations appear
});

test("invalid selections are rejected", () => {
  const deck = createDeck();
  assert.throws(() => drawCards(deck, [5, 5, 9], 3, false), /twice/);
  assert.throws(() => drawCards(deck, [5, 9], 3, false), /exactly 3/);
  assert.throws(() => drawCards(deck, [5, 9, 78], 3, false), /not a valid/);
  assert.throws(() => drawCards(deck, [5, 9, -1], 3, false), /not a valid/);
  assert.throws(() => drawCards(deck, [5, 9, 1.5], 3, false), /not a valid/);
});

test("a deck with a missing or duplicated card is rejected", () => {
  const broken = createDeck();
  broken[1] = 0;
  assert.throws(() => drawCards(broken, [0], 1, false), /duplicate/);
  assert.throws(() => drawCards(createDeck().slice(0, 77), [0], 1, false), /78/);
  assert.equal(DECK_SIZE, 78);
});