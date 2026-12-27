import { secureRoute } from "@/lib/http-security";
import { limitRequest } from "@/lib/request-limit";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { sendContactNotification } from "@/lib/email";
import { services } from "@/lib/services";

const contact = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(1).max(4000),
  subject: z.string().refine((value) => services.some(({ name }) => name === value)).optional(),
  reference: z.union([z.literal(""), z.string().url().max(2048).regex(/^https?:\/\//i)]).optional(),
});

async function handlePOST(req: Request) {
  const parsed = contact.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Check the contact details and reference link" }, { status: 400 });
  }

  const { name, email, message, subject, reference } = parsed.data;
  const limited = await limitRequest(req, "contact", email.toLowerCase(), 5, 15);
  if (limited) return limited;
  const fullMessage = reference && subject ? `${message}\n\nReference track: ${reference}` : message;
  await prisma.contactMessage.create({ data: { name, email, message: fullMessage, subject } });
  await sendContactNotification({ name, email, message: fullMessage }).catch(() => {});

  return NextResponse.json({ ok: true });
}

export const POST = secureRoute(handlePOST, { scope: "/api/contact" });
