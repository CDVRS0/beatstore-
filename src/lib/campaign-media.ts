import { readFile } from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { r2 } from "@/lib/r2";
import { readCampaignPresentation } from "@/lib/campaign-email";

const maxArtworkBytes = 2 * 1024 * 1024;
const imageTypes: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

export async function readCampaignArtwork(key: string) {
  const object = await r2.send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME || "cdvrs-beat-store", Key: key }));
  const contentType = object.ContentType?.split(";")[0].toLowerCase() || "";
  if (!imageTypes[contentType] || !object.ContentLength || object.ContentLength > maxArtworkBytes || !object.Body) {
    throw new Error("Use a PNG, JPEG, WebP or GIF cover no larger than 2 MB.");
  }
  const content = Buffer.from(await object.Body.transformToByteArray());
  if (content.length > maxArtworkBytes) throw new Error("Artwork exceeds 2 MB.");
  return { content, contentType, extension: imageTypes[contentType] };
}

export async function prepareCampaignMedia(value: unknown) {
  const presentation = readCampaignPresentation(value);
  const [logo, artwork] = await Promise.all([
    readFile(path.join(process.cwd(), "public/brand/cdvrs-logo.png")),
    presentation.artworkKey ? readCampaignArtwork(presentation.artworkKey) : null,
  ]);
  const attachments = [
    { filename: "cdvrs-logo.png", content: logo, contentType: "image/png", inlineContentId: "cdvrs-logo" },
    ...(artwork ? [{ filename: "beat-artwork." + artwork.extension, content: artwork.content, contentType: artwork.contentType, inlineContentId: "beat-artwork" }] : []),
  ];
  return { presentation, attachments };
}
export type PreparedCampaignMedia = Awaited<ReturnType<typeof prepareCampaignMedia>>;
