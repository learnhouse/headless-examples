import { errorResponse, getCertifications } from "../../../../src/lib/learnhouse";

// GET /api/courses/{uuid}/certifications → certificate templates for the course
export const onRequestGet: PagesFunction = async ({ params }) => {
  try {
    return Response.json(await getCertifications(String(params.uuid)));
  } catch (err) {
    return errorResponse(err);
  }
};
