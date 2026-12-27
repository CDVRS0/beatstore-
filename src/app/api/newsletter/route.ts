import { secureRoute } from "@/lib/http-security";
import { limitRequest } from "@/lib/request-limit";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendNewsletterWelcome } from "@/lib/email";

const signup = z.object({ email: z.string().trim().email().max(254), consent: z.literal(true) });

async function handlePOST(req: Request) {
  const result = signup.safeParse(await req.json().catch(() => null));
  if (!result.success) {
    return NextResponse.json({ error: "Valid email and marketing consent required" }, { status: 400 });
  }

  const email = result.data.email.toLowerCase();
  const limited = await limitRequest(req, "newsletter", email.toLowerCase(), 5, 15);
  if (limited) return limited;
  const unsubscribeToken = randomUUID();
  const consentAt = new Date();
  const created = await prisma.newsletterSubscriber.createMany({
    data: { email, consentAt, unsubscribeToken },
    skipDuplicates: true,
  });
  if (created.count) await sendNewsletterWelcome(email, unsubscribeToken);

  return NextResponse.json({ ok: true });
}

export const POST = secureRoute(handlePOST, { scope: "/api/newsletter" });
