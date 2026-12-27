CREATE TABLE "ServiceTurnaround" (
  "serviceId" TEXT NOT NULL PRIMARY KEY,
  "minDays" INTEGER,
  "maxDays" INTEGER,
  CONSTRAINT "ServiceTurnaround_valid_range" CHECK (
    ("minDays" IS NULL AND "maxDays" IS NULL) OR
    ("minDays" IS NOT NULL AND "maxDays" IS NOT NULL AND "minDays" BETWEEN 1 AND 365 AND "maxDays" BETWEEN "minDays" AND 365)
  )
);
