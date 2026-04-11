import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.LEARNHOUSE_API_URL || "http://localhost:1338";
const API_TOKEN = process.env.LEARNHOUSE_API_TOKEN || "";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const filePath = path.join("/");

  try {
    const res = await fetch(`${API_URL}/content/${filePath}`, {
      headers: {
        Authorization: `Bearer ${API_TOKEN}`,
      },
    });

    if (!res.ok) {
      return new NextResponse(null, { status: res.status });
    }

    const contentType = res.headers.get("Content-Type") || "application/octet-stream";
    const buffer = await res.arrayBuffer();

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, immutable",
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
