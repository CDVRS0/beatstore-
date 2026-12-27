import { createHmac, createHash, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

type EvidenceDownload = {
  key: string; fileName: string; fileId: string;
  orderId: string; orderNumber: string; orderItemId?: string;
  context: Record<string, unknown>;
};

export const agreementDigest = (text: string | null) => text ? createHash("sha256").update(text).digest("hex") : null;

export async function evidenceDownloadUrl(input: EvidenceDownload): Promise<string | null> {
  if (process.env.DOWNLOAD_EVIDENCE_ENABLED !== "true") return null;
  const secret = process.env.DOWNLOAD_GATEWAY_SECRET;
  const gateway = new URL(process.env.DOWNLOAD_GATEWAY_URL || "https://unconfigured.invalid");
  if (!secret || secret.length < 43 || gateway.protocol !== "https:" || gateway.hostname === "unconfigured.invalid" || gateway.username || gateway.password || gateway.search || gateway.hash) {
    throw new Error("Download evidence gateway is not configured");
  }
  const id = randomUUID();
  const now = Math.floor(Date.now() / 1000);
  const expires = now + 15 * 60;
  const payload = Buffer.from(JSON.stringify({ v: 1, aud: "cdvlabs-download", id, key: input.key, fileName: input.fileName, iat: now, exp: expires })).toString("base64url");
  const signature = createHmac("sha256", Buffer.from(secret, "base64url")).update(payload).digest("base64url");
  const context = JSON.stringify(input.context);
  await prisma.$executeRaw`INSERT INTO download_evidence.tickets(id,expires_at,order_id,order_number,order_item_id,file_id,file_name,context)
    VALUES (${id}::uuid,${new Date(expires * 1000)},${input.orderId},${input.orderNumber},${input.orderItemId ?? null},${input.fileId},${input.fileName},${context}::jsonb)`;
  gateway.pathname = "/download";
  gateway.searchParams.set("ticket", `${payload}.${signature}`);
  return gateway.toString();
}
