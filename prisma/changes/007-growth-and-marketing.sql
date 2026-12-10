BEGIN;

CREATE TABLE "VerifiedRevenue" (
  "reference" TEXT NOT NULL PRIMARY KEY,
  "category" TEXT NOT NULL CHECK ("category" IN ('engineering', 'production', 'products')),
  "received" DATE NOT NULL,
  "amount" DECIMAL(10, 2) NOT NULL CHECK ("amount" > 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "VerifiedRevenue_received_idx" ON "VerifiedRevenue"("received");

CREATE TABLE "CampaignDraft" (
  "slug" TEXT NOT NULL PRIMARY KEY,
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "approvedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "JourneyEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "visitor" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "source" TEXT,
  "campaign" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "JourneyEvent_createdAt_kind_idx" ON "JourneyEvent"("createdAt", "kind");
CREATE INDEX "JourneyEvent_visitor_kind_createdAt_idx" ON "JourneyEvent"("visitor", "kind", "createdAt");

COMMIT;
