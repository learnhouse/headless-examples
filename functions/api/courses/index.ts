import { errorResponse, getOrgUuid, listCourses } from "../../../src/lib/learnhouse";

// GET /api/courses → { courses, orgUuid }
// Public course listing: works on any LearnHouse plan.
export const onRequestGet: PagesFunction = async () => {
  try {
    const courses = await listCourses();
    const orgUuid = await getOrgUuid(courses);
    return Response.json({ courses, orgUuid });
  } catch (err) {
    return errorResponse(err);
  }
};
