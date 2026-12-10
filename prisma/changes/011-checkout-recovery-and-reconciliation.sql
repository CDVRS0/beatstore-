BEGIN;

ALTER TABLE "Order"
  ADD COLUMN "processingFee" DECIMAL(10, 2),
  ADD COLUMN "reconciledAt" TIMESTAMP(3),
  ADD COLUMN "checkoutVisitor" TEXT;

ALTER TABLE "JourneyEvent" ADD COLUMN "purchaseKey" TEXT UNIQUE;

CREATE TABLE "BasketReminder" (
  "orderId" TEXT NOT NULL PRIMARY KEY REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "token" TEXT NOT NULL UNIQUE,
  "consentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "claimedAt" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3)
);

CREATE TABLE "RequestLimit" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "hits" INTEGER NOT NULL
);
CREATE INDEX "RequestLimit_expiresAt_idx" ON "RequestLimit"("expiresAt");

COMMIT;
