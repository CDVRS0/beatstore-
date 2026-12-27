import { secureRoute } from "@/lib/http-security";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

async function handleGET() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any)?.role !== "admin") return new NextResponse("Unauthorized", { status: 401 });
  const content = await readFile(path.join(process.cwd(), "docs/licensing/summary-and-checklist.pdf"));
  return new NextResponse(new Uint8Array(content), { headers: { "Content-Type": "application/pdf", "Content-Disposition": "attachment; filename=CDVLABS-licensing-summary-and-checklist.pdf", "Cache-Control": "private, no-store" } });
}

export const GET = secureRoute(handleGET, { scope: "/api/admin/licensing-summary" });
