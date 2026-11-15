import EssayPage from "../../_components/essay-page";

export default async function Page({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  return <EssayPage courseUuid={courseUuid} activityUuid={activityUuid} />;
}
