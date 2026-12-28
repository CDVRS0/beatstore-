export async function uploadToR2(params: {
  file: File;
  beatId: string;
  folder: "artwork" | "preview" | "files";
}): Promise<string> {
  const { file, beatId, folder } = params;

  const presignRes = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ beatId, folder, fileName: file.name, contentType: file.type || "application/octet-stream" }),
  });
  if (!presignRes.ok) {
    const details = await presignRes.json().catch(() => null);
    throw new Error(details?.error || "Could not prepare upload. Check your admin session.");
  }
  const { uploadUrl, storageKey } = await presignRes.json();

  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  }).catch(() => {
    throw new Error(`Could not reach storage for ${file.name}. Check that the file is available locally and retry.`);
  });
  if (!putRes.ok) throw new Error(`Storage rejected ${file.name} (HTTP ${putRes.status}).`);

  return storageKey;
}
