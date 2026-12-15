#!/bin/sh
# Explicit release command only; normal Preview builds do not run maintenance.
set -eu
prisma generate
node scripts/configure-production-webhook.cjs
node scripts/preflight-production.cjs
node --import tsx --test scripts/campaign-email.test.ts
prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script --exit-code
next build
