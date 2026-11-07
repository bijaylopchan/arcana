import { Router, type Request, type Response, type NextFunction } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";
import { createDeck, secureShuffle, cutDeck, drawCards } from "../engine/shuffle.js";

export const readingsRouter = Router();

// Express 4 does not catch errors in async handlers, so we wrap them.
const wrap =
  (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };

const readingInclude = {
  spread: { include: { positions: { orderBy: { order: "asc" } } } },
  drawnCards: { include: { card: true, position: true } },
} satisfies Prisma.ReadingInclude;

type FullReading = Prisma.ReadingGetPayload<{ include: typeof readingInclude }>;

async function loadReading(id: string): Promise<FullReading> {
  const reading = await prisma.reading.findUnique({ where: { id }, include: readingInclude });
  if (!reading) throw new HttpError(404, "Reading not found");
  return reading;
}

// What the browser is allowed to see. The shuffled deck is NEVER included,
// and card identities are hidden until the reading is revealed.
function toView(r: FullReading) {
  const locked = ["LOCKED", "REVEALED", "INTERPRETED"].includes(r.status);
  const revealed = r.status === "REVEALED" || r.status === "INTERPRETED";

  const drawn = !locked
    ? []
    : [...r.drawnCards]
        .sort((a, b) => a.position.order - b.position.order)
        .map((d) => ({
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
              keywords: d.reversed ? d.card.reversedKeywords : d.card.uprightKeywords,
              meaning: d.reversed ? d.card.reversedMeaning : d.card.uprightMeaning,
            },
          }),
        }));

  return {
    id: r.id,
    question: r.question,
    status: r.status,
    reversalsEnabled: r.reversalsEnabled,
    spread: {
      slug: r.spread.slug,
      name: r.spread.name,
      cardCount: r.spread.cardCount,
      positions: r.spread.positions.map((p) => ({ order: p.order, name: p.name, meaning: p.meaning })),
    },
    cutIndex: r.cutIndex,
    createdAt: r.createdAt,
    lockedAt: r.lockedAt,
    revealedAt: r.revealedAt,
    drawn,
  };
}

// List the available spreads
readingsRouter.get(
  "/spreads",
  wrap(async (_req, res) => {
    const spreads = await prisma.tarotSpread.findMany({
      include: { positions: { orderBy: { order: "asc" } } },
      orderBy: { cardCount: "asc" },
    });
    res.json(
      spreads.map((s) => ({
        slug: s.slug,
        name: s.name,
        description: s.description,
        cardCount: s.cardCount,
        positions: s.positions.map((p) => ({ order: p.order, name: p.name, meaning: p.meaning })),
      })),
    );
  }),
);

// Step 1: set an intention
readingsRouter.post(
  "/readings",
  wrap(async (req, res) => {
    const { question, spreadSlug, reversalsEnabled } = req.body ?? {};
    if (typeof question !== "string" || !question.trim() || question.length > 500) {
      throw new HttpError(400, "Please enter a question (up to 500 characters)");
    }
    if (typeof spreadSlug !== "string") throw new HttpError(400, "Please choose a spread");
    if (typeof reversalsEnabled !== "boolean") {
      throw new HttpError(400, "reversalsEnabled must be true or false");
    }
    const spread = await prisma.tarotSpread.findUnique({ where: { slug: spreadSlug } });
    if (!spread) throw new HttpError(404, "Spread not found");

    const reading = await prisma.reading.create({
      data: { question: question.trim(), spreadId: spread.id, reversalsEnabled },
    });
    res.status(201).json(toView(await loadReading(reading.id)));
  }),
);

// See a reading (safe to call again after a refresh)
readingsRouter.get(
  "/readings/:id",
  wrap(async (req, res) => {
    res.json(toView(await loadReading(req.params.id)));
  }),
);

// Step 2: shuffle the full 78-card deck (once only)
readingsRouter.post(
  "/readings/:id/shuffle",
  wrap(async (req, res) => {
    const id = req.params.id;
    await loadReading(id);
    const result = await prisma.reading.updateMany({
      where: { id, status: "INTENTION_SET" },
      data: { deckOrder: secureShuffle(createDeck()), status: "SHUFFLED" },
    });
    if (result.count === 0) throw new HttpError(409, "This reading has already been shuffled");
    res.json(toView(await loadReading(id)));
  }),
);

// Step 3: cut the deck. Send { "cutIndex": 30 } to cut, or {} to skip.
readingsRouter.post(
  "/readings/:id/cut",
  wrap(async (req, res) => {
    const id = req.params.id;
    const reading = await loadReading(id);
    if (reading.status !== "SHUFFLED") throw new HttpError(409, "The deck can only be cut right after shuffling");

    let deckOrder = reading.deckOrder;
    let cutIndex: number | null = null;
    const requested = req.body?.cutIndex;
    if (requested !== undefined && requested !== null) {
      try {
        deckOrder = cutDeck(deckOrder, requested);
      } catch (e) {
        throw new HttpError(400, (e as Error).message);
      }
      cutIndex = requested;
    }

    const result = await prisma.reading.updateMany({
      where: { id, status: "SHUFFLED" },
      data: { deckOrder, cutIndex, status: "CUT" },
    });
    if (result.count === 0) throw new HttpError(409, "The deck has already been cut");
    res.json(toView(await loadReading(id)));
  }),
);

// Step 4: choose face-down cards. Send { "slots": [7, 23, 41] }. This locks the draw.
readingsRouter.post(
  "/readings/:id/select",
  wrap(async (req, res) => {
    const id = req.params.id;
    const reading = await loadReading(id);
    if (reading.status !== "CUT") throw new HttpError(409, "Cards can only be chosen after the cut step");

    const slots = req.body?.slots;
    if (!Array.isArray(slots)) throw new HttpError(400, "slots must be a list of card positions");

    let drawn;
    try {
      drawn = drawCards(reading.deckOrder, slots, reading.spread.cardCount, reading.reversalsEnabled);
    } catch (e) {
      throw new HttpError(400, (e as Error).message);
    }

    const positionIds = new Map(reading.spread.positions.map((p) => [p.order, p.id]));

    await prisma.$transaction(async (tx) => {
      const locked = await tx.reading.updateMany({
        where: { id, status: "CUT" },
        data: { status: "LOCKED", lockedAt: new Date() },
      });
      if (locked.count === 0) throw new HttpError(409, "The cards for this reading are already locked");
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

    res.json(toView(await loadReading(id)));
  }),
);

// Step 5: reveal the cards. Calling it again just shows the same cards.
readingsRouter.post(
  "/readings/:id/reveal",
  wrap(async (req, res) => {
    const id = req.params.id;
    const reading = await loadReading(id);
    if (reading.status === "REVEALED" || reading.status === "INTERPRETED") {
      res.json(toView(reading));
      return;
    }
    if (reading.status !== "LOCKED") throw new HttpError(409, "Choose your cards before revealing them");

    await prisma.reading.updateMany({
      where: { id, status: "LOCKED" },
      data: { status: "REVEALED", revealedAt: new Date() },
    });
    res.json(toView(await loadReading(id)));
  }),
);