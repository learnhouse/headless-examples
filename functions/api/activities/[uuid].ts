import { errorResponse, getActivity } from "../../../src/lib/learnhouse";

// GET /api/activities/{uuid} → full activity, including its content
export const onRequestGet: PagesFunction = async ({ params }) => {
  try {
    return Response.json(await getActivity(String(params.uuid)));
  } catch (err) {
    return errorResponse(err);
  }
};
