
import { Router, type Request, type Response, type NextFunction } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";
import {
  createDeck,
  secureShuffle,
  cutDeck,
  drawCards,
} from "../engine/shuffle.js";

export const readingsRouter = Router();

// Express 4 does not automatically catch rejected async handlers.
const wrap =
  (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };

const readingInclude = {
  spread: {
    include: {
      positions: { orderBy: { order: "asc" } },
    },
  },
  drawnCards: {
    include: {
      card: true,
      position: true,
    },
  },
} satisfies Prisma.ReadingInclude;

type FullReading = Prisma.ReadingGetPayload<{
  include: typeof readingInclude;
}>;

async function loadReading(id: string): Promise<FullReading> {
  const reading = await prisma.reading.findUnique({
    where: { id },
    include: readingInclude,
  });

  if (!reading) {
    throw new HttpError(404, "Reading not found");
  }

  return reading;
}

// Only expose information the browser is allowed to see.
// The shuffled deck and card identities stay private until reveal.
async function toView(r: FullReading) {
  const locked = ["LOCKED", "REVEALED", "INTERPRETED"].includes(r.status);
  const revealed = ["REVEALED", "INTERPRETED"].includes(r.status);

  const sortedDrawn = [...r.drawnCards].sort(
    (a, b) => a.position.order - b.position.order,
  );

  const drawn = !locked
    ? []
    : sortedDrawn.map((d) => ({
        position: d.position.order,
        positionName: d.position.name,
        positionMeaning: d.position.meaning,
        deckIndex: d.deckIndex,
        ...(revealed && {
          reversed: d.reversed,
          card: {
            id: d.card.id,
            name: d.card.name,
            arcana: d.card.arcana,
            suit: d.card.suit,
            imageFile: d.card.imageFile,
            keywords: d.reversed
              ? d.card.reversedKeywords
              : d.card.uprightKeywords,
            meaning: d.reversed
              ? d.card.reversedMeaning
              : d.card.uprightMeaning,
          },
        }),
      }));

  // Only retrieve the complete deck after the reading is revealed.
  // The database stores the shuffled/cut order as card IDs.
  let deckCards: {
    deckIndex: number;
    selected: boolean;
    reversed?: boolean;
    card: {
      id: number;
      name: string;
      arcana: string;
      suit: string | null;
      imageFile: string | null;
    };
  }[] = [];

  if (revealed) {
    const cards = await prisma.tarotCard.findMany({
      where: {
        id: { in: r.deckOrder },
      },
      select: {
        id: true,
        name: true,
        arcana: true,
        suit: true,
        imageFile: true,
      },
    });

    const cardsById = new Map(cards.map((card) => [card.id, card]));

    const selectedByDeckIndex = new Map(
      sortedDrawn.map((d) => [d.deckIndex, d.reversed]),
    );

    deckCards = r.deckOrder.flatMap((cardId, deckIndex) => {
      const card = cardsById.get(cardId);

      // Skip missing records rather than returning an invalid card.
      if (!card) return [];

      const selected = selectedByDeckIndex.has(deckIndex);

      return [{
        deckIndex,
        selected,
        ...(selected && {
          reversed: selectedByDeckIndex.get(deckIndex)!,
        }),
        card,
      }];
    });

    if (deckCards.length !== 78) {
      throw new HttpError(
        500,
        "The complete tarot deck could not be loaded",
      );
    }
  }

  return {
    id: r.id,
    question: r.question,
    status: r.status,
    reversalsEnabled: r.reversalsEnabled,
    spread: {
      slug: r.spread.slug,
      name: r.spread.name,
      cardCount: r.spread.cardCount,
      positions: r.spread.positions.map((p) => ({
        order: p.order,
        name: p.name,
        meaning: p.meaning,
      })),
    },
    cutIndex: r.cutIndex,
    createdAt: r.createdAt,
    lockedAt: r.lockedAt,
    revealedAt: r.revealedAt,
    drawn,
    deckCards,
  };
}

// GET /api/spreads
// List available tarot spreads.
readingsRouter.get(
  "/spreads",
  wrap(async (_req, res) => {
    const spreads = await prisma.tarotSpread.findMany({
      include: {
        positions: { orderBy: { order: "asc" } },
      },
      orderBy: { cardCount: "asc" },
    });

    res.json(
      spreads.map((s) => ({
        slug: s.slug,
        name: s.name,
        description: s.description,
        cardCount: s.cardCount,
        positions: s.positions.map((p) => ({
          order: p.order,
          name: p.name,
          meaning: p.meaning,
        })),
      })),
    );
  }),
);

// POST /api/readings
// Step 1: Create a reading and set an intention.
readingsRouter.post(
  "/readings",
  wrap(async (req, res) => {
    const { question, spreadSlug, reversalsEnabled } = req.body ?? {};

    if (
      typeof question !== "string" ||
      !question.trim() ||
      question.trim().length > 500
    ) {
      throw new HttpError(
        400,
        "Please enter a question (up to 500 characters)",
      );
    }

    if (typeof spreadSlug !== "string" || !spreadSlug.trim()) {
      throw new HttpError(400, "Please choose a spread");
    }

    if (typeof reversalsEnabled !== "boolean") {
      throw new HttpError(
        400,
        "reversalsEnabled must be true or false",
      );
    }

    const spread = await prisma.tarotSpread.findUnique({
      where: { slug: spreadSlug },
      include: { positions: true },
    });

    if (!spread) {
      throw new HttpError(404, "Spread not found");
    }

    if (spread.positions.length !== spread.cardCount) {
      throw new HttpError(
        500,
        "Spread configuration is incomplete",
      );
    }

    const reading = await prisma.reading.create({
      data: {
        question: question.trim(),
        spreadId: spread.id,
        reversalsEnabled,
        deckOrder: [],
      },
    });

    res
      .status(201)
      .json(await toView(await loadReading(reading.id)));
  }),
);

// GET /api/readings/:id
// Retrieve an existing reading after a refresh.
readingsRouter.get(
  "/readings/:id",
  wrap(async (req, res) => {
    res.json(await toView(await loadReading(req.params.id)));
  }),
);

// POST /api/readings/:id/shuffle
// Step 2: Securely shuffle the 78-card deck.
readingsRouter.post(
  "/readings/:id/shuffle",
  wrap(async (req, res) => {
    const id = req.params.id;

    await loadReading(id);

    const result = await prisma.reading.updateMany({
      where: {
        id,
        status: "INTENTION_SET",
      },
      data: {
        deckOrder: secureShuffle(createDeck()),
        status: "SHUFFLED",
      },
    });

    if (result.count === 0) {
      throw new HttpError(
        409,
        "This reading has already been shuffled",
      );
    }

    res.json(await toView(await loadReading(id)));
  }),
);

// POST /api/readings/:id/cut
// Step 3: Cut the deck or skip the cut.
// Body: { "cutIndex": 30 } or {}
readingsRouter.post(
  "/readings/:id/cut",
  wrap(async (req, res) => {
    const id = req.params.id;
    const reading = await loadReading(id);

    if (reading.status !== "SHUFFLED") {
      throw new HttpError(
        409,
        "The deck can only be cut right after shuffling",
      );
    }

    let deckOrder = reading.deckOrder;
    let cutIndex: number | null = null;

    const requested = req.body?.cutIndex;

    if (requested !== undefined && requested !== null) {
      if (
        typeof requested !== "number" ||
        !Number.isInteger(requested)
      ) {
        throw new HttpError(400, "Cut index must be a whole number");
      }

      try {
        deckOrder = cutDeck(deckOrder, requested);
      } catch (e) {
        throw new HttpError(400, (e as Error).message);
      }

      cutIndex = requested;
    }

    const result = await prisma.reading.updateMany({
      where: {
        id,
        status: "SHUFFLED",
      },
      data: {
        deckOrder,
        cutIndex,
        status: "CUT",
      },
    });

    if (result.count === 0) {
      throw new HttpError(409, "The deck has already been cut");
    }

    res.json(await toView(await loadReading(id)));
  }),
);

// POST /api/readings/:id/select
// Step 4: Select face-down card positions.
// Body: { "slots": [7, 23, 41] }
readingsRouter.post(
  "/readings/:id/select",
  wrap(async (req, res) => {
    const id = req.params.id;
    const reading = await loadReading(id);

    if (reading.status !== "CUT") {
      throw new HttpError(
        409,
        "Cards can only be chosen after the cut step",
      );
    }

    const slots = req.body?.slots;

    if (!Array.isArray(slots)) {
      throw new HttpError(
        400,
        "slots must be a list of card positions",
      );
    }

    let drawn;

    try {
      drawn = drawCards(
        reading.deckOrder,
        slots,
        reading.spread.cardCount,
        reading.reversalsEnabled,
      );
    } catch (e) {
      throw new HttpError(400, (e as Error).message);
    }

    const positionIds = new Map(
      reading.spread.positions.map((p) => [p.order, p.id]),
    );

    if (drawn.some((d) => !positionIds.has(d.position))) {
      throw new HttpError(
        500,
        "Spread positions do not match the required card count",
      );
    }

    // Lock the reading and save the draw in one transaction.
    // If another request locks it first, this transaction fails.
    await prisma.$transaction(async (tx) => {
      const locked = await tx.reading.updateMany({
        where: {
          id,
          status: "CUT",
        },
        data: {
          status: "LOCKED",
          lockedAt: new Date(),
        },
      });

      if (locked.count === 0) {
        throw new HttpError(
          409,
          "The cards for this reading are already locked",
        );
      }

      await tx.drawnCard.createMany({
        data: drawn.map((d) => ({
          readingId: id,
          positionId: positionIds.get(d.position)!,
          cardId: d.cardId,
          deckIndex: d.deckIndex,
          reversed: d.reversed,
        })),
      });
    });

    res.json(await toView(await loadReading(id)));
  }),
);

// POST /api/readings/:id/reveal
// Step 5: Reveal the selected cards and the complete deck.
readingsRouter.post(
  "/readings/:id/reveal",
  wrap(async (req, res) => {
    const id = req.params.id;
    const reading = await loadReading(id);

    if (
      reading.status === "REVEALED" ||
      reading.status === "INTERPRETED"
    ) {
      res.json(await toView(reading));
      return;
    }

    if (reading.status !== "LOCKED") {
      throw new HttpError(
        409,
        "Choose your cards before revealing them",
      );
    }

    const result = await prisma.reading.updateMany({
      where: {
        id,
        status: "LOCKED",
      },
      data: {
        status: "REVEALED",
        revealedAt: new Date(),
      },
    });

    if (result.count === 0) {
      throw new HttpError(
        409,
        "The cards have already been revealed",
      );
    }

    // Reload after changing status so toView can safely expose the deck.
    res.json(await toView(await loadReading(id)));
  }),
);
