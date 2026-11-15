import { errorResponse, getCertifications } from "@/lib/learnhouse";

// GET /api/courses/{uuid}/certifications → certificate templates for the course
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ uuid: string }> }
) {
  const { uuid } = await params;
  try {
    return Response.json(await getCertifications(uuid));
  } catch (err) {
    return errorResponse(err);
  }
}
