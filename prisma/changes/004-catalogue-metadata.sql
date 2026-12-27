BEGIN;

ALTER TABLE "Beat"
  ADD COLUMN "seoTitle" TEXT,
  ADD COLUMN "seoDescription" TEXT;

COMMIT;
