import { prisma } from "@/lib/prisma";

export type DownloadEvidence = {
  id: string; issued_at: Date; order_number: string; file_name: string;
  context: Record<string, unknown>;
  events: { requestId: string; phase: string; recordedAt: string; detail: Record<string, unknown> }[];
};

export async function downloadEvidence(order: string, limit = 100) {
  return prisma.$queryRaw<DownloadEvidence[]>`WITH selected AS (
    SELECT id,issued_at,order_number,file_name,context FROM download_evidence.tickets
    WHERE (${order}='' OR order_number=${order}) ORDER BY issued_at DESC LIMIT ${limit}
  ) SELECT t.*, COALESCE((SELECT jsonb_agg(jsonb_build_object('requestId',e.request_id,'phase',e.phase,'recordedAt',e.recorded_at,'detail',e.detail) ORDER BY e.recorded_at)
    FROM download_evidence.events e WHERE e.ticket_id=t.id),'[]'::jsonb) AS events FROM selected t ORDER BY t.issued_at DESC`;
}
