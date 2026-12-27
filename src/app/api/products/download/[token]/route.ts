import { secureRoute } from "@/lib/http-security";
import { digitalProductKey } from "@/lib/digital-products";
import { prisma } from "@/lib/prisma";
import { getDownloadUrl } from "@/lib/r2";
import { evidenceDownloadUrl } from "@/lib/download-evidence";

export const dynamic = "force-dynamic";

async function handleGET(_request: Request, { params: paramsPromise }: { params: Promise<{ token: string }> }) {
  const params = await paramsPromise;
  if (!/^[0-9a-f-]{36}$/i.test(params.token)) return new Response(null, { status: 404 });
  const order = await prisma.digitalProductOrder.findUnique({ where: { downloadToken: params.token } });
  if (!order || order.status !== "PAID" || !process.env.R2_PRIVATE_BUCKET_NAME ||
      process.env.R2_PRIVATE_BUCKET_NAME === (process.env.R2_BUCKET_NAME || "cdvrs-beat-store") || !digitalProductKey.test(order.fileKey)) {
    return new Response(null, { status: 404 });
  }
  const fileName = order.fileKey.slice(order.fileKey.lastIndexOf("/") + 1);
  const audited = await evidenceDownloadUrl({ key: order.fileKey, fileName, fileId: order.productSlug,
    orderId: order.id, orderNumber: order.id, context: { kind: "digital-product", title: order.title, paidStatusAtIssue: order.status } });
  const url = audited || await getDownloadUrl(order.fileKey, fileName, 60);
  return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}

export const GET = secureRoute(handleGET, { scope: "/api/products/download/[token]" });
