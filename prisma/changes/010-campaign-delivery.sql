BEGIN;

CREATE TABLE "CampaignDelivery" (
  "campaign" TEXT NOT NULL,
  "approvedAt" TIMESTAMP(3) NOT NULL,
  "subscriber" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "providerId" TEXT,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("campaign", "approvedAt", "subscriber")
);
CREATE INDEX "CampaignDelivery_campaign_approvedAt_checkedAt_idx" ON "CampaignDelivery"("campaign", "approvedAt", "checkedAt");

COMMIT;
