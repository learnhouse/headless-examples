import AssignmentPage from "../../_components/assignment-page";

export default async function Page({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  return <AssignmentPage courseUuid={courseUuid} activityUuid={activityUuid} />;
}
