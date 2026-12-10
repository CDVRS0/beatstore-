BEGIN;

CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'CLOSED');
ALTER TABLE "ContactMessage"
  ADD COLUMN "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
  ADD COLUMN "statusChangedAt" TIMESTAMP(3);
CREATE INDEX "ContactMessage_status_createdAt_idx" ON "ContactMessage"("status", "createdAt");

COMMIT;
