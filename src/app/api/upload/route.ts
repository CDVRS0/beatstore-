import { z } from "zod";
import { secureRoute } from "@/lib/http-security";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getUploadUrl, buildKey } from "@/lib/r2";

async function handlePOST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any)?.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const upload = z.object({
    beatId: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
    folder: z.enum(["artwork", "preview", "files"]),
    fileName: z.string().min(1).max(255).regex(/^[^\r\n\x00/\\]+$/),
    contentType: z.string().min(1).max(100),
  }).safeParse(await req.json());
  if (!upload.success) return NextResponse.json({ error: "Invalid upload details" }, { status: 400 });
  const { beatId, folder, fileName, contentType } = upload.data;
  const extensions = { artwork: /\.(png|jpe?g|webp|gif)$/i, preview: /\.(mp3|wav|m4a)$/i, files: /\.(mp3|wav|zip)$/i };
  const types = { artwork: /^(image\/(png|jpeg|webp|gif))$/, preview: /^(audio\/(mpeg|mp3|wav|x-wav|mp4)|application\/octet-stream)$/, files: /^(audio\/(mpeg|mp3|wav|x-wav)|application\/(zip|x-zip-compressed|octet-stream))$/ };
  if (!extensions[folder].test(fileName) || !types[folder].test(contentType)) return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
  if (folder === "files" && (!process.env.R2_PRIVATE_BUCKET_NAME || process.env.R2_PRIVATE_BUCKET_NAME === process.env.R2_BUCKET_NAME)) {
    return NextResponse.json({ error: "Private deliverable storage must be configured before uploading full-resolution files." }, { status: 503 });
  }
  const storageKey = buildKey(beatId, folder, fileName);
  const uploadUrl = await getUploadUrl(storageKey, contentType);

  return NextResponse.json({ uploadUrl, storageKey });
}

export const POST = secureRoute(handlePOST, { scope: "/api/upload" });
