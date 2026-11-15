import { errorResponse, getActivity } from "@/lib/learnhouse";

// GET /api/activities/{uuid} → full activity, including its content
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ uuid: string }> }
) {
  const { uuid } = await params;
  try {
    return Response.json(await getActivity(uuid));
  } catch (err) {
    return errorResponse(err);
  }
}
