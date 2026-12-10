import { digitalProductKey } from "@/lib/digital-products";
import { prisma } from "@/lib/prisma";
import { getDownloadUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { token: string } }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.token)) return new Response(null, { status: 404 });
  const order = await prisma.digitalProductOrder.findUnique({ where: { downloadToken: params.token } });
  if (!order || order.status !== "PAID" || !process.env.R2_PRIVATE_BUCKET_NAME ||
      process.env.R2_PRIVATE_BUCKET_NAME === (process.env.R2_BUCKET_NAME || "cdvrs-beat-store") || !digitalProductKey.test(order.fileKey)) {
    return new Response(null, { status: 404 });
  }
  const fileName = order.fileKey.slice(order.fileKey.lastIndexOf("/") + 1);
  const url = await getDownloadUrl(order.fileKey, fileName, 60);
  return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
