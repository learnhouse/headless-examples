import { errorResponse, getCourseContent } from "../../../../src/lib/learnhouse";

// GET /api/courses/{uuid}/content → { [activity_uuid]: ActivityDetail }
// Every lesson's body at once, for course-wide features (reading time,
// quiz decks, outlines, slides). If some lessons could not be fetched the
// response says so in X-LH-Partial and is not cached by the browser hooks.
export const onRequestGet: PagesFunction = async ({ params }) => {
  try {
    const { content, missing } = await getCourseContent(String(params.uuid));
    return Response.json(content, { headers: missing.length ? { "X-LH-Partial": missing.join(",") } : {} });
  } catch (err) {
    return errorResponse(err);
  }
};
