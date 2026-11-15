import type { NextRequest } from "next/server";
import { errorResponse, searchOrg } from "@/lib/learnhouse";

// GET /api/search?q=…&limit=… → courses, lessons, discussions and podcasts
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() || "";
  const limit = Math.min(Number(request.nextUrl.searchParams.get("limit")) || 10, 50);
  // LearnHouse rejects queries under 3 characters (422).
  if (q.length < 3) {
    return Response.json({
      courses: [], activities: [], discussions: [], podcasts: [],
      total_courses: 0, total_activities: 0, total_discussions: 0, total_podcasts: 0,
    });
  }
  try {
    return Response.json(await searchOrg(q, limit));
  } catch (err) {
    return errorResponse(err);
  }
}
