import type { Prisma } from "@prisma/client";

// Older production rows use this name for demos. Demos have a separate
// tagged-file route and must never become paid licences or checkout items.
export const storeLicenseWhere = {
  NOT: { name: { equals: "Tagged preview", mode: "insensitive" } },
} satisfies Prisma.LicenseWhereInput;
