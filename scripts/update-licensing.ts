import { PrismaClient } from "@prisma/client";
import { LICENSE_TIERS, licenseTemplateData } from "../src/lib/licensing";

const prisma = new PrismaClient();
async function main() {
  // Only future offers are updated. Existing order snapshots stay untouched.
  await prisma.$transaction(async (tx) => {
    const historicalItems = await tx.orderItem.findMany({ where: { agreementSnapshot: null }, include: { license: true } });
    for (const item of historicalItems) {
      await tx.orderItem.update({ where: { id: item.id }, data: { agreementSnapshot: item.agreementText || item.license.agreementText, fileFormatsSnapshot: item.license.fileFormats } });
    }
    for (const tier of LICENSE_TIERS) {
      const data = licenseTemplateData(tier);
      const existing = await tx.licenseTemplate.findMany({ where: { name: tier.name } });
      if (!existing.length) await tx.licenseTemplate.create({ data });
      else await tx.licenseTemplate.updateMany({ where: { name: tier.name }, data });
      const { defaultPrice, description, ...offer } = data;
      await tx.license.updateMany({ where: { name: tier.name }, data: { ...offer, price: defaultPrice } });
    }
  }, { timeout: 120000 });
  console.log("Updated standard licence templates and future beat offers to version 1.0. Historical orders were not changed.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
