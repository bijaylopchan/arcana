import { Router, type Request, type Response, type NextFunction } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";
import { buildTraditional, type ReadingCard } from "../interpret/prompt.js";
import { interpretWithAI } from "../interpret/ai.js";

export const interpretRouter = Router();

const wrap =
  (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };

async function loadRevealedReading(id: string) {
  const reading = await prisma.reading.findUnique({
    where: { id },
    include: {
      spread: true,
      drawnCards: { include: { card: true, position: true }, orderBy: { position: { order: "asc" } } },
    },
  });
  if (!reading) throw new HttpError(404, "Reading not found");
  if (reading.status !== "REVEALED" && reading.status !== "INTERPRETED") {
    throw new HttpError(409, "Reveal the cards before asking for an interpretation");
  }
  return reading;
}

async function storedView(readingId: string) {
  const rows = await prisma.interpretation.findMany({ where: { readingId } });
  const trad = rows.find((r) => r.type === "TRADITIONAL");
  const ai = rows.find((r) => r.type === "AI");
  return {
    traditional: trad ? JSON.parse(trad.content) : null,
    ai: ai ? { ...JSON.parse(ai.content), model: ai.model } : null,
  };
}

// Read what has already been generated (never creates anything)
interpretRouter.get(
  "/readings/:id/interpretation",
  wrap(async (req, res) => {
    await loadRevealedReading(req.params.id);
    res.json(await storedView(req.params.id));
  }),
);

// Generate the interpretation. Safe to call again: stored results are returned as they are.
interpretRouter.post(
  "/readings/:id/interpret",
  wrap(async (req, res) => {
    const id = req.params.id;
    const reading = await loadRevealedReading(id);

    const cards: ReadingCard[] = reading.drawnCards.map((d) => ({
      position: d.position.order,
      positionName: d.position.name,
      positionMeaning: d.position.meaning,
      cardName: d.card.name,
      reversed: d.reversed,
      keywords: d.reversed ? d.card.reversedKeywords : d.card.uprightKeywords,
      meaning: d.reversed ? d.card.reversedMeaning : d.card.uprightMeaning,
    }));

    // 1. Traditional meanings, from our own database. Saved once, never overwritten.
    await prisma.interpretation.createMany({
      data: [{ readingId: id, type: "TRADITIONAL", content: JSON.stringify(buildTraditional(cards)) }],
      skipDuplicates: true,
    });

    // 2. AI interpretation, only if we don't have one yet.
    let aiError: string | undefined;
    const existing = await prisma.interpretation.findUnique({ where: { readingId_type: { readingId: id, type: "AI" } } });
    if (!existing) {
      try {
        const { result, model } = await interpretWithAI(reading.question, reading.spread.name, reading.reversalsEnabled, cards);
        await prisma.interpretation.createMany({
          data: [{ readingId: id, type: "AI", content: JSON.stringify(result), model }],
          skipDuplicates: true,
        });
        await prisma.reading.updateMany({ where: { id, status: "REVEALED" }, data: { status: "INTERPRETED" } });
      } catch (e) {
        aiError = e instanceof HttpError ? e.message : "The AI interpretation could not be generated right now.";
        if (!(e instanceof HttpError)) console.error(e);
      }
    }

    res.json({ ...(await storedView(id)), ...(aiError && { aiError }) });
  }),
);