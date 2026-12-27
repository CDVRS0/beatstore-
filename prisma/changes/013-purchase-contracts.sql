-- Preserve the live purchase-contract fields introduced outside the original main baseline.
-- Safe for deployments that already have these nullable columns.
BEGIN;
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "artistLegalName" TEXT,
  ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "agreementText" TEXT;
COMMIT;
