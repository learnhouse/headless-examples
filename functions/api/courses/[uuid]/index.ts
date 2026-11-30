import { errorResponse, getCourse } from "../../../../src/lib/learnhouse";

// GET /api/courses/{uuid} → course + chapter/activity tree (one upstream call)
export const onRequestGet: PagesFunction = async ({ params }) => {
  try {
    return Response.json(await getCourse(String(params.uuid)));
  } catch (err) {
    return errorResponse(err);
  }
};
