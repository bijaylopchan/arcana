-- CreateEnum
CREATE TYPE "Arcana" AS ENUM ('MAJOR', 'MINOR');

-- CreateEnum
CREATE TYPE "Suit" AS ENUM ('WANDS', 'CUPS', 'SWORDS', 'PENTACLES');

-- CreateEnum
CREATE TYPE "ReadingStatus" AS ENUM ('INTENTION_SET', 'SHUFFLED', 'CUT', 'LOCKED', 'REVEALED', 'INTERPRETED');

-- CreateEnum
CREATE TYPE "InterpretationType" AS ENUM ('TRADITIONAL', 'AI');

-- CreateTable
CREATE TABLE "TarotCard" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "arcana" "Arcana" NOT NULL,
    "suit" "Suit",
    "number" INTEGER NOT NULL,
    "uprightKeywords" TEXT[],
    "reversedKeywords" TEXT[],
    "uprightMeaning" TEXT NOT NULL,
    "reversedMeaning" TEXT NOT NULL,
    "imageFile" TEXT,

    CONSTRAINT "TarotCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TarotSpread" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "cardCount" INTEGER NOT NULL,

    CONSTRAINT "TarotSpread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpreadPosition" (
    "id" SERIAL NOT NULL,
    "spreadId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,

    CONSTRAINT "SpreadPosition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reading" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "question" TEXT NOT NULL,
    "spreadId" INTEGER NOT NULL,
    "reversalsEnabled" BOOLEAN NOT NULL,
    "status" "ReadingStatus" NOT NULL DEFAULT 'INTENTION_SET',
    "deckOrder" INTEGER[],
    "cutIndex" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "revealedAt" TIMESTAMP(3),

    CONSTRAINT "Reading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrawnCard" (
    "id" SERIAL NOT NULL,
    "readingId" TEXT NOT NULL,
    "positionId" INTEGER NOT NULL,
    "cardId" INTEGER NOT NULL,
    "deckIndex" INTEGER NOT NULL,
    "reversed" BOOLEAN NOT NULL,

    CONSTRAINT "DrawnCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Interpretation" (
    "id" SERIAL NOT NULL,
    "readingId" TEXT NOT NULL,
    "type" "InterpretationType" NOT NULL,
    "content" TEXT NOT NULL,
    "model" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Interpretation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TarotCard_name_key" ON "TarotCard"("name");

-- CreateIndex
CREATE UNIQUE INDEX "TarotSpread_slug_key" ON "TarotSpread"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "SpreadPosition_spreadId_order_key" ON "SpreadPosition"("spreadId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "DrawnCard_readingId_cardId_key" ON "DrawnCard"("readingId", "cardId");

-- CreateIndex
CREATE UNIQUE INDEX "DrawnCard_readingId_positionId_key" ON "DrawnCard"("readingId", "positionId");

-- CreateIndex
CREATE UNIQUE INDEX "Interpretation_readingId_type_key" ON "Interpretation"("readingId", "type");

-- AddForeignKey
ALTER TABLE "SpreadPosition" ADD CONSTRAINT "SpreadPosition_spreadId_fkey" FOREIGN KEY ("spreadId") REFERENCES "TarotSpread"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reading" ADD CONSTRAINT "Reading_spreadId_fkey" FOREIGN KEY ("spreadId") REFERENCES "TarotSpread"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrawnCard" ADD CONSTRAINT "DrawnCard_readingId_fkey" FOREIGN KEY ("readingId") REFERENCES "Reading"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrawnCard" ADD CONSTRAINT "DrawnCard_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "SpreadPosition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrawnCard" ADD CONSTRAINT "DrawnCard_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "TarotCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interpretation" ADD CONSTRAINT "Interpretation_readingId_fkey" FOREIGN KEY ("readingId") REFERENCES "Reading"("id") ON DELETE CASCADE ON UPDATE CASCADE;
