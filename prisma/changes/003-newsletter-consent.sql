BEGIN;

ALTER TABLE "NewsletterSubscriber"
  ADD COLUMN "consentAt" TIMESTAMP(3),
  ADD COLUMN "unsubscribedAt" TIMESTAMP(3),
  ADD COLUMN "unsubscribeToken" TEXT UNIQUE;

COMMIT;
