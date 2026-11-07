import { PrismaClient } from "@prisma/client";
import { majorArcana } from "./data/majorArcana.js";
import { minorArcana } from "./data/minorArcana.js";
import { spreads } from "./data/spreads.js";
import type { CardSeed } from "./data/types.js";

const prisma = new PrismaClient();

const allCards: CardSeed[] = [...majorArcana, ...minorArcana];

function validate(cards: CardSeed[]) {
  if (cards.length !== 78) throw new Error(`Expected 78 cards, found ${cards.length}`);
  const ids = new Set(cards.map((c) => c.id));
  const names = new Set(cards.map((c) => c.name));
  if (ids.size !== cards.length) throw new Error("Duplicate card id found");
  if (names.size !== cards.length) throw new Error("Duplicate card name found");
  for (const c of cards) {
    if (!c.uprightMeaning || !c.reversedMeaning) throw new Error(`${c.name} is missing a meaning`);
    if (!c.uprightKeywords.length || !c.reversedKeywords.length) throw new Error(`${c.name} is missing keywords`);
  }
}

async function main() {
  validate(allCards);

  for (const card of allCards) {
    await prisma.tarotCard.upsert({ where: { id: card.id }, update: card, create: card });
  }

  for (const s of spreads) {
    const spread = await prisma.tarotSpread.upsert({
      where: { slug: s.slug },
      update: { name: s.name, description: s.description, cardCount: s.positions.length },
      create: { slug: s.slug, name: s.name, description: s.description, cardCount: s.positions.length },
    });
    for (const p of s.positions) {
      await prisma.spreadPosition.upsert({
        where: { spreadId_order: { spreadId: spread.id, order: p.order } },
        update: { name: p.name, meaning: p.meaning },
        create: { spreadId: spread.id, ...p },
      });
    }
  }

  const count = await prisma.tarotCard.count();
  console.log(`Seeded ${count} cards (target: 78) and ${spreads.length} spreads.`);
}

main().finally(() => prisma.$disconnect());