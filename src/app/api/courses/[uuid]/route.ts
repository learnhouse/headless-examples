import { errorResponse, getCourse } from "@/lib/learnhouse";

// GET /api/courses/{uuid} → course + chapter/activity tree (one upstream call)
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ uuid: string }> }
) {
  const { uuid } = await params;
  try {
    return Response.json(await getCourse(uuid));
  } catch (err) {
    return errorResponse(err);
  }
}
