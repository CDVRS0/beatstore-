import { neon } from "@neondatabase/serverless";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow" };
const deny = (status, extra = {}) => new Response(null, { status, headers: { ...headers, ...extra } });
const decode = text => Uint8Array.from(atob(text.replace(/-/g,"+").replace(/_/g,"/")), c => c.charCodeAt(0));

export async function verifyTicket(value, secret, now = Date.now()) {
  if (!secret || secret.length < 43 || !value || value.length > 4096) return null;
  try {
    const [payload, signature, extra] = value.split(".");
    if (extra !== undefined || !/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return null;
    const key = await crypto.subtle.importKey("raw", decode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("HMAC", key, decode(signature), new TextEncoder().encode(payload))) return null;
    const ticket = JSON.parse(new TextDecoder().decode(decode(payload)));
    if (ticket.v !== 1 || ticket.aud !== "cdvlabs-download" || !/^[0-9a-f-]{36}$/.test(ticket.id) ||
        !Number.isInteger(ticket.exp) || !Number.isInteger(ticket.iat) || ticket.iat > now / 1000 + 30 || ticket.exp <= now / 1000 || ticket.exp - ticket.iat > 900 ||
        typeof ticket.key !== "string" || ticket.key.length>1024 || !/^(beats\/[a-zA-Z0-9_-]+\/files\/|products\/)/.test(ticket.key) || ticket.key.split("/").some(part=>part===".."||part===".") || /[\r\n\x00]/.test(ticket.key) ||
        typeof ticket.fileName !== "string" || ticket.fileName.length > 255 || /[\r\n\x00]/.test(ticket.fileName)) return null;
    return ticket;
  } catch { return null; }
}

export function parseRange(value, size) {
  if (!Number.isSafeInteger(size) || size < 0) throw new Error("Invalid object size");
  if (!value) return { start: 0, end: size - 1, length: size, status: 200 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2]) || size === 0) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start || (!match[1] && Number(match[2]) === 0)) return null;
  return { start, end, length: end - start + 1, status: 206 };
}

async function writeEvent(env, ticket, requestId, phase, payload) {
  const sql = neon(env.EVIDENCE_DATABASE_URL);
  const result = await sql.query("SELECT download_evidence.record_transfer($1::uuid,$2::uuid,$3::text,$4::jsonb) AS accepted", [ticket.id, requestId, phase, JSON.stringify(payload)]);
  if (result[0]?.accepted !== 1) throw new Error("Evidence write rejected");
}

export async function handleDownload(request, env, ctx, dependencies = {}) {
  const url = new URL(request.url);
  if (url.pathname !== "/download") return deny(404);
  if (!["GET","HEAD"].includes(request.method)) return deny(405, { Allow: "GET, HEAD" });
  const ticket = await verifyTicket(url.searchParams.get("ticket"), env.DOWNLOAD_GATEWAY_SECRET);
  if (!ticket) return deny(403);
  let object;
  try { object = await env.PAID_FILES.head(ticket.key); } catch { return deny(503); }
  if (!object) return deny(404);
  const range = parseRange(request.headers.get("range"), object.size);
  if (!range) return deny(416, { "Content-Range": `bytes */${object.size}` });
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Content-Type", object.httpMetadata?.contentType || "application/octet-stream");
  responseHeaders.set("Content-Length", String(range.length));
  responseHeaders.set("Accept-Ranges", "bytes");
  responseHeaders.set("ETag", object.httpEtag || `"${object.etag}"`);
  responseHeaders.set("Content-Disposition", `attachment; filename="${ticket.fileName.replace(/[^a-zA-Z0-9._ -]/g,"_")}"; filename*=UTF-8''${encodeURIComponent(ticket.fileName).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())}`);
  if (range.status === 206) responseHeaders.set("Content-Range", `bytes ${range.start}-${range.end}/${object.size}`);
  // Metadata probes never count as transfers.
  if (request.method === "HEAD") return new Response(null, { status: range.status, headers: responseHeaders });
  let body;
  try {
    const result = await env.PAID_FILES.get(ticket.key, { onlyIf: { etagMatches: object.etag }, ...(range.status === 206 ? { range: { offset: range.start, length: range.length } } : {}) });
    if (!result || !("body" in result)) return deny(409);
    body = result.body;
  } catch { return deny(503); }
  const requestId = crypto.randomUUID();
  responseHeaders.set("X-Download-Request-Id", requestId);
  const record = dependencies.recordEvent || writeEvent;
  const detail = { outcome: "stream_started", status: range.status, expectedBytes: range.length, objectBytes: object.size, rangeStart: range.start, rangeEnd: range.end, etag: object.etag, startedAt: new Date().toISOString(), bytesStreamed: null };
  try { await record(env, ticket, requestId, "started", detail); }
  catch { await body.cancel().catch(()=>{}); return deny(503); }
  // Native pipe + FixedLengthStream provides backpressure without a JS callback per
  // chunk. Large archives stream without buffering or Vercel's request timeout.
  const stream = dependencies.makeStream ? dependencies.makeStream(range.length) : new FixedLengthStream(range.length);
  ctx.waitUntil((async()=>{
    let outcome = "stream_finished";
    try { await body.pipeTo(stream.writable); }
    // Both upstream failure and downstream cancellation interrupt the stream.
    // Do not attribute the cause to the buyer when the runtime cannot prove it.
    catch { outcome = "stream_interrupted"; }
    const finished = { ...detail, outcome, finishedAt: new Date().toISOString(), bytesStreamed: outcome === "stream_finished" ? range.length : null };
    for (let attempt=0; attempt<3; attempt++) {
      try { await record(env, ticket, requestId, "finished", finished); return; }
      catch { if (attempt<2) await new Promise(resolve=>setTimeout(resolve,100*(attempt+1))); }
    }
    // A missing finish stays unknown in the evidence viewer, never "completed".
    console.error("Download evidence finish could not be persisted", { requestId });
  })());
  return new Response(stream.readable, { status: range.status, headers: responseHeaders });
}

export default { fetch: (request, env, ctx) => handleDownload(request, env, ctx) };
