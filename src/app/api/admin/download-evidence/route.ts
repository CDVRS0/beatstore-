import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { downloadEvidence } from "@/lib/download-evidence-report";
import { secureRoute } from "@/lib/http-security";

async function handleGET(request: Request) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  const order = new URL(request.url).searchParams.get("order")?.trim();
  if (!order || order.length>100) return Response.json({ error: "An order number is required" }, { status: 400, headers });
  const rows = await downloadEvidence(order,5001);
  const filename = order.replace(/[^a-zA-Z0-9_-]/g,"_");
  return Response.json({ generatedAt: new Date().toISOString(), order, truncated: rows.length>5000,
    interpretation: "Server-observed stream evidence; not proof of receipt, saving or listening by a particular person. Missing finishes are unknown; ranges can overlap.", records: rows.slice(0,5000) },
    { headers: { ...headers, "Content-Disposition": `attachment; filename="download-evidence-${filename}.json"` } });
}
export const GET = secureRoute(handleGET,{scope:"/api/admin/download-evidence"});
