BEGIN;

CREATE TABLE "DigitalProduct" (
  "slug" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "price" DECIMAL(10, 2) NOT NULL CHECK ("price" >= 0.50),
  "fileKey" TEXT NOT NULL,
  "published" BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE "DigitalProductOrder" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "productSlug" TEXT NOT NULL REFERENCES "DigitalProduct"("slug") ON DELETE RESTRICT ON UPDATE CASCADE,
  "title" TEXT NOT NULL,
  "fileKey" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "total" DECIMAL(10, 2) NOT NULL,
  "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
  "stripeSessionId" TEXT UNIQUE,
  "stripePaymentIntent" TEXT,
  "downloadToken" TEXT NOT NULL UNIQUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "DigitalProductOrder_status_createdAt_idx" ON "DigitalProductOrder"("status", "createdAt");
CREATE INDEX "DigitalProductOrder_stripePaymentIntent_idx" ON "DigitalProductOrder"("stripePaymentIntent");

COMMIT;
