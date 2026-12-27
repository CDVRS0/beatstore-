BEGIN;

CREATE TABLE "Collection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL UNIQUE,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "CollectionBeat" (
    "collectionId" TEXT NOT NULL REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "beatId" TEXT NOT NULL REFERENCES "Beat"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    PRIMARY KEY ("collectionId", "beatId")
);

CREATE INDEX "CollectionBeat_beatId_idx" ON "CollectionBeat"("beatId");

INSERT INTO "Collection" ("id", "slug", "name", "description", "updatedAt") VALUES
  ('soul', 'soul', 'The Soul Collection', 'Soulful hip-hop, neo-soul, alternative R&B, melodic production and warm samples.', CURRENT_TIMESTAMP),
  ('underground', 'underground', 'The Underground Collection', 'Gritty hip-hop, experimental rap, cinematic production, UK underground and melodic trap.', CURRENT_TIMESTAMP),
  ('groove', 'groove', 'The Groove Collection', 'Afro house, amapiano, future beats, Miami bass and dance-inspired production.', CURRENT_TIMESTAMP);

COMMIT;
