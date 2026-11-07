import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTraditional, buildMessages, validateAiOutput, type ReadingCard } from "./prompt.js";

const cards: ReadingCard[] = [
  { position: 1, positionName: "Past", positionMeaning: "p", cardName: "The Fool", reversed: false, keywords: ["beginnings"], meaning: "A fresh start." },
  { position: 2, positionName: "Present", positionMeaning: "p", cardName: "Four of Wands", reversed: true, keywords: ["instability"], meaning: "Unsettled." },
  { position: 3, positionName: "Future", positionMeaning: "p", cardName: "Strength", reversed: false, keywords: ["courage"], meaning: "Courage." },
];

const good = {
  cards: [
    { position: 1, interpretation: "Fool energy. The Fool in your past shows a leap." },
    { position: 2, interpretation: "The Four of Wands is reversed here, suggesting unsettled ground." },
    { position: 3, interpretation: "Strength points to patience ahead." },
  ],
  synthesis: "Together these cards...",
  reflection: "What would courage look like this week?",
};

test("traditional meanings come straight from the card data", () => {
  const t = buildTraditional(cards);
  assert.equal(t[1].orientation, "reversed");
  assert.equal(t[0].meaning, "A fresh start.");
});

test("the prompt includes every card but never a deck", () => {
  const { user, system } = buildMessages("Q?", "Three-Card Reading", true, cards);
  for (const c of cards) assert.ok(user.includes(c.cardName));
  assert.ok(user.includes("REVERSED"));
  assert.ok(system.includes("never change"));
});

test("a complete, correct AI answer passes", () => {
  const out = validateAiOutput(JSON.stringify(good), cards);
  assert.equal(out.cards.length, 3);
});

test("an answer that skips a card is rejected", () => {
  const bad = { ...good, cards: good.cards.slice(0, 2) };
  assert.throws(() => validateAiOutput(JSON.stringify(bad), cards), /every card/);
});

test("an answer that names the wrong card is rejected", () => {
  const bad = { ...good, cards: [good.cards[0], good.cards[1], { position: 3, interpretation: "The Tower arrives." }] };
  assert.throws(() => validateAiOutput(JSON.stringify(bad), cards), /Strength/);
});

test("an answer that ignores a reversal is rejected", () => {
  const bad = { ...good, cards: [good.cards[0], { position: 2, interpretation: "The Four of Wands brings joy." }, good.cards[2]] };
  assert.throws(() => validateAiOutput(JSON.stringify(bad), cards), /reversed/);
});

test("invalid JSON or missing parts are rejected", () => {
  assert.throws(() => validateAiOutput("not json", cards), /valid JSON/);
  assert.throws(() => validateAiOutput(JSON.stringify({ ...good, synthesis: "" }), cards), /synthesis/);
  assert.throws(() => validateAiOutput(JSON.stringify({ ...good, reflection: undefined }), cards), /reflection/);
});