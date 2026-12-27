import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

import { LICENSE_TIERS, licenseTemplateData } from "../src/lib/licensing";

const LICENSE_TEMPLATES = LICENSE_TIERS.map(licenseTemplateData);

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || "you@cdvrswrld.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "change-me-before-seeding";

  const existingAdmin = await prisma.admin.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.admin.create({
      data: { email: adminEmail, passwordHash, name: "CDVRS" },
    });
    console.log(`✔ Created admin account: ${adminEmail}`);
  } else {
    console.log(`… Admin account already exists: ${adminEmail}`);
  }

  for (const template of LICENSE_TEMPLATES) {
    const existing = await prisma.licenseTemplate.findFirst({ where: { name: template.name } });
    if (!existing) {
      await prisma.licenseTemplate.create({ data: template });
      console.log(`✔ Created license template: ${template.name}`);
    }
  }

  console.log("\nSeed complete. Log in to /admin/login with the admin credentials above.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
