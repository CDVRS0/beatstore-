import { z } from "zod";

export const campaignPresentationSchema = z.object({
  version: z.literal(1),
  beatId: z.string().max(100).nullable(),
  beatTitle: z.string().max(300).nullable(),
  artworkKey: z.string().max(1000).nullable(),
  destinationPath: z.string().regex(/^\/(?:shop|beats\/[a-zA-Z0-9_%.-]+)$/),
  buttonLabel: z.string().trim().min(1).max(60),
}).strict();
export type CampaignPresentation = z.infer<typeof campaignPresentationSchema>;

export function readCampaignPresentation(value: unknown): CampaignPresentation {
  if (value == null) return {
    version: 1, beatId: null, beatTitle: null, artworkKey: null,
    destinationPath: "/shop", buttonLabel: "Listen / Buy beats",
  };
  return campaignPresentationSchema.parse(value);
}

function escape(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
function safeUrl(value: string, image = false) {
  if (value.startsWith("/") && !value.startsWith("//") && !/[\\\r\n]/.test(value)) return escape(value);
  if (value === "#unsubscribe-preview") return value;
  if (image && /^cid:[a-z0-9-]+$/.test(value)) return value;
  const url = new URL(value);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) throw new Error("Invalid email URL");
  if (url.username || url.password) throw new Error("Invalid email URL");
  return escape(url.href);
}

export function renderCampaignEmail(params: {
  subject: string; body: string; buttonLabel: string; destinationUrl: string;
  unsubscribeUrl: string; logoSrc: string; artworkSrc?: string; artworkAlt?: string;
}) {
  const title = escape(params.subject);
  const body = params.body.split(/\n\s*\n/).map((part) =>
    '<p style="margin:0 0 20px;font-size:16px;line-height:1.7;color:#c6cbd6;">' + escape(part).replace(/\n/g, "<br>") + "</p>").join("");
  const artwork = params.artworkSrc ? '<tr><td style="padding:0 32px;"><img src="' + safeUrl(params.artworkSrc, true) +
    '" alt="' + escape(params.artworkAlt || "Featured beat artwork") +
    '" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:12px;"></td></tr>' : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#080a0f;font-family:Arial,Helvetica,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${title}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#080a0f;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#11151e;border:1px solid #242b38;border-radius:16px;">
<tr><td align="center" style="padding:12px 24px 24px;background:#080a0f;border-radius:16px 16px 0 0;">
<img src="${safeUrl(params.logoSrc, true)}" width="112" height="112" alt="CDVRS logo" style="display:block;width:112px;height:112px;border:0;">
<p style="margin:0;color:#ffffff;font-size:13px;font-weight:700;letter-spacing:4px;">CDVRS</p>
<p style="margin:8px 0 0;color:#8b95a7;font-size:11px;letter-spacing:2px;">BEATS &amp; PRODUCTION</p></td></tr>
${artwork}
<tr><td style="padding:32px;"><p style="margin:0 0 12px;color:#65a6ff;font-size:11px;font-weight:700;letter-spacing:2px;">CREATE YOUR WORLD</p>
<h1 style="margin:0 0 20px;color:#ffffff;font-size:28px;line-height:1.25;">${title}</h1>
${body}
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#2e5cff" style="border-radius:8px;background:#2e5cff;">
<a href="${safeUrl(params.destinationUrl)}" style="display:inline-block;padding:16px 24px;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;border:1px solid #2e5cff;border-radius:8px;">${escape(params.buttonLabel)}</a>
</td></tr></table>
<p style="margin:20px 0 0;color:#8b95a7;font-size:12px;line-height:1.7;">Preview the beat and choose your licence on the store.</p></td></tr>
<tr><td style="padding:24px 32px;border-top:1px solid #242b38;color:#8b95a7;font-size:12px;line-height:1.7;">
You're receiving this because you opted in to CDVRS news and offers.<br>
<a href="${safeUrl(params.unsubscribeUrl)}" style="color:#a8bdff;text-decoration:underline;">Unsubscribe</a> at any time.
</td></tr></table></td></tr></table></body></html>`;
}
