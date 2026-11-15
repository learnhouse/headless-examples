import { errorResponse, getCourseContent } from "@/lib/learnhouse";

// GET /api/courses/{uuid}/content → { [activity_uuid]: ActivityDetail }
// Every lesson's body at once, for course-wide features (reading time,
// quiz decks, outlines, slides). If some lessons could not be fetched the
// response says so in X-LH-Partial and is not cached by the browser hooks.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ uuid: string }> }
) {
  const { uuid } = await params;
  try {
    const { content, missing } = await getCourseContent(uuid);
    return Response.json(content, {
      headers: missing.length ? { "X-LH-Partial": missing.join(",") } : {},
    });
  } catch (err) {
    return errorResponse(err);
  }
}
