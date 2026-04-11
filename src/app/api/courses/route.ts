import { NextResponse } from "next/server";

const API_URL = process.env.LEARNHOUSE_API_URL || "http://127.0.0.1:1338";
const API_TOKEN = process.env.LEARNHOUSE_API_TOKEN || "";
const ORG_SLUG = process.env.LEARNHOUSE_ORG_SLUG || "default";
const ORG_UUID = process.env.LEARNHOUSE_ORG_UUID || "";

// Public courses endpoint — works against any LearnHouse install and
// does not require a Pro plan the way /api/v1/admin/... does.
export async function GET() {
  try {
    const url = `${API_URL}/api/v1/courses/org_slug/${ORG_SLUG}/page/1/limit/50?include_unpublished=true`;
    const res = await fetch(url, {
      headers: API_TOKEN ? { Authorization: `Bearer ${API_TOKEN}` } : {},
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return NextResponse.json(
        {
          error: `LearnHouse API responded with ${res.status}`,
          upstream: url,
          detail: body.slice(0, 500) || undefined,
        },
        { status: res.status }
      );
    }

    const courses = await res.json();
    return NextResponse.json({ courses, orgUuid: ORG_UUID });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: message, apiUrl: API_URL },
      { status: 502 }
    );
  }
}
