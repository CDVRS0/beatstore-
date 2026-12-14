import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-static";
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon() {
  const logo = await readFile(path.join(process.cwd(), "public/brand/cdvrs-logo.png"));
  return new ImageResponse(
    <div style={{
      display: "flex", position: "relative", width: "100%", height: "100%",
      background: "#080a0f", borderRadius: 12, overflow: "hidden",
    }}>
      <img src={`data:image/png;base64,${logo.toString("base64")}`} alt=""
        width={90} height={90} style={{ position: "absolute", left: -13, top: -13 }} />
    </div>,
    size,
  );
}
