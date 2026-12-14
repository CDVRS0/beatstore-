-- Optional saved design for newsletter announcements. No existing data is removed.
ALTER TABLE "CampaignDraft" ADD COLUMN IF NOT EXISTS "presentation" JSONB;
-- A new HTML layout must be reviewed before an older announcement can be sent.
UPDATE "CampaignDraft" SET "approvedAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" <> 'basket' AND "approvedAt" IS NOT NULL;
