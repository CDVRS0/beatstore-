import { secureRoute } from "@/lib/http-security";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createLicencePdf, createSplitSheetPdf } from "@/lib/licence-pdf";

async function handleGET(req: Request, { params: paramsPromise }: { params: Promise<{ token: string }> }) {
  const params = await paramsPromise;
  const item = await prisma.orderItem.findUnique({ where: { downloadToken: params.token }, include: { order: true } });
  if (!item || item.order.status !== "PAID" || !item.agreementSnapshot) return new NextResponse("Document unavailable", { status: 404 });
  const kind = new URL(req.url).searchParams.get("kind") || "licence";
  if (!["licence", "split-sheet"].includes(kind) || (kind === "split-sheet" && item.order.termsVersion !== "1.0")) return new NextResponse("Document unavailable", { status: 404 });
  const order = item.order;
  const record = { orderNumber: order.orderNumber, customerAddress: order.customerAddress, customerName: order.customerName || "Buyer named on original order", beatTitle: item.beatTitle, newSongTitle: item.newSongTitle, licenseName: item.licenseName, purchaseDate: order.paidAt || order.createdAt, termsVersion: order.termsVersion || "Historical terms", agreement: item.agreementSnapshot, consentText: order.consentText, consentAt: order.immediateAccessAt };
  const content = kind === "licence" ? await createLicencePdf(record) : await createSplitSheetPdf(record);
  return new NextResponse(new Uint8Array(content), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${kind}.pdf"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
}

export const GET = secureRoute(handleGET, { scope: "/api/order-documents/[token]" });
