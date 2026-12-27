import { NextRequest } from "next/server";
import { auditSecurity } from "@/lib/security-audit";

export class RequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function readBoundedBody(request: Request, maxBytes: number) {
  if (Number(request.headers.get("content-length")) > maxBytes) throw new RequestError(413, "Request is too large");
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new RequestError(413, "Request is too large"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)); }
  catch { throw new RequestError(400, "Invalid request encoding"); }
}

type Policy = { scope: string; maxBytes?: number; origin?: boolean; json?: boolean };
// Keep each route's authorization/payment checks inside the handler.
export function secureRoute<C>(handler: (request: NextRequest, context: C) => Promise<Response>, policy: Policy) {
  return async (request: NextRequest, context: C): Promise<Response> => {
    try {
      let bounded = request;
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        if (policy.origin !== false && request.headers.get("origin") !== new URL(request.url).origin) {
          throw new RequestError(403, "Submit this request from the website");
        }
        if (policy.json !== false && request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
          throw new RequestError(415, "Content-Type must be application/json");
        }
        const body = await readBoundedBody(request, policy.maxBytes ?? 16_384);
        if (policy.json !== false) {
          try { const parsed = JSON.parse(body); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(); }
          catch { throw new RequestError(400, "Invalid JSON request"); }
        }
        bounded = new NextRequest(request.url, { method: request.method, headers: request.headers, body, signal: request.signal });
      }
      const response = await handler(bounded, context);
      if (response.status >= 400) await auditSecurity("request_rejected", policy.scope, response.status);
      return response;
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 500;
      await auditSecurity(error instanceof RequestError ? "request_rejected" : "handler_error", policy.scope, status);
      if (!(error instanceof RequestError)) console.error("API request failed", { scope: policy.scope });
      return Response.json({ error: error instanceof RequestError ? error.message : "Request could not be completed" }, { status, headers: { "Cache-Control": "no-store" } });
    }
  };
}
