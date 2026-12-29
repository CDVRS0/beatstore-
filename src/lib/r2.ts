import { S3Client, HeadObjectCommand, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const BUCKET = process.env.R2_BUCKET_NAME || "cdvrs-beat-store";
// Enable after copying existing deliverables to a verified private bucket.
const PRIVATE_BUCKET = process.env.R2_PRIVATE_BUCKET_NAME || BUCKET;

export const r2 = new S3Client({
  // Keep browser uploads on the account origin allowed by connect-src.
  forcePathStyle: true,
  // The browser supplies the body only after the PUT has been signed.
  requestChecksumCalculation: "WHEN_REQUIRED",
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
  },
});

function bucketFor(key: string) {
  return /^beats\/[^/]+\/files\//.test(key) ? PRIVATE_BUCKET : BUCKET;
}

/** Returns a short-lived URL the admin's browser can PUT a file to directly. */
export async function getUploadUrl(key: string, contentType: string) {
  const command = new PutObjectCommand({ Bucket: bucketFor(key), Key: key, ContentType: contentType });
  return getSignedUrl(r2, command, { expiresIn: 60 * 5 }); // 5 minutes
}

/** Returns a short-lived URL to fetch a private object (e.g. full-res deliverables). */
export async function getDownloadUrl(key: string, fileName?: string, expiresInSeconds = 60 * 15) {
  const command = new GetObjectCommand({
    Bucket: PRIVATE_BUCKET,
    Key: key,
    ResponseContentDisposition: fileName ? `attachment; filename="${fileName.replace(/[^a-zA-Z0-9._ -]/g, "_")}"; filename*=UTF-8\'\'${encodeURIComponent(fileName).replace(/[\'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase())}` : undefined,
  });
  return getSignedUrl(r2, command, { expiresIn: expiresInSeconds });
}

export async function deleteObject(key: string) {
  await r2.send(new DeleteObjectCommand({ Bucket: bucketFor(key), Key: key }));
}

/** Public URL for objects stored in the public-facing prefix (artwork, tagged previews). */
export function publicUrl(key: string) {
  const base = process.env.NEXT_PUBLIC_CDN_URL || "";
  return `${base.replace(/\/$/, "")}/${key.replace(/^\//, "")}`;
}

/** Generates a namespaced storage key, e.g. beats/<beatId>/artwork/cover.jpg */
export function buildKey(beatId: string, folder: "artwork" | "preview" | "files", fileName: string) {
  const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `beats/${beatId}/${folder}/${Date.now()}-${safe}`;
}

export function getTaggedDemoUrl(key: string) {
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: key,
    ResponseContentDisposition: 'attachment; filename="cdvlabs-tagged-demo.mp3"',
  });
  return getSignedUrl(r2, command, { expiresIn: 60 });
}


export async function checkPrivateProductFile(key: string) {
  if (!process.env.R2_PRIVATE_BUCKET_NAME || PRIVATE_BUCKET === BUCKET) return false;
  try {
    const object = await r2.send(new HeadObjectCommand({ Bucket: PRIVATE_BUCKET, Key: key }));
    return Boolean(object.ContentLength);
  } catch {
    return false;
  }
}
