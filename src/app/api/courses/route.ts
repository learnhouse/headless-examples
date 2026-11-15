import { errorResponse, getOrgUuid, listCourses, warmCache } from "@/lib/learnhouse";

// GET /api/courses → { courses, orgUuid }
// Public course listing: works on any LearnHouse plan.
export async function GET() {
  try {
    const courses = await listCourses();
    warmCache();
    const orgUuid = await getOrgUuid(courses);
    return Response.json({ courses, orgUuid });
  } catch (err) {
    return errorResponse(err);
  }
}
