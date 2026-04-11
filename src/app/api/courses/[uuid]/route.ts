import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.LEARNHOUSE_API_URL || "http://127.0.0.1:1338";
const API_TOKEN = process.env.LEARNHOUSE_API_TOKEN || "";
const ORG_UUID = process.env.LEARNHOUSE_ORG_UUID || "";

const headers: HeadersInit = API_TOKEN
  ? { Authorization: `Bearer ${API_TOKEN}` }
  : {};

// Public course detail + meta endpoints. Meta already returns the
// chapter/activity tree so a single request is enough.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> }
) {
  const { uuid } = await params;

  try {
    const metaUrl = `${API_URL}/api/v1/courses/${uuid}/meta?with_unpublished_activities=true&slim=true`;
    const metaRes = await fetch(metaUrl, {
      headers,
      signal: AbortSignal.timeout(5000),
    });

    if (metaRes.ok) {
      const data = await metaRes.json();
      data.org_uuid = data.org_uuid || ORG_UUID;
      return NextResponse.json(data);
    }

    // Fallback: just the course record without chapter tree.
    const courseUrl = `${API_URL}/api/v1/courses/${uuid}`;
    const courseRes = await fetch(courseUrl, {
      headers,
      signal: AbortSignal.timeout(5000),
    });

    if (!courseRes.ok) {
      const body = await courseRes.text().catch(() => "");
      return NextResponse.json(
        {
          error: `Course not found (${courseRes.status})`,
          upstream: courseUrl,
          detail: body.slice(0, 500) || undefined,
        },
        { status: courseRes.status }
      );
    }

    const course = await courseRes.json();
    return NextResponse.json({ ...course, chapters: [], org_uuid: ORG_UUID });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: message, apiUrl: API_URL },
      { status: 502 }
    );
  }
}
