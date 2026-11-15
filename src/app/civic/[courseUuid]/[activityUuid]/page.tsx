import CivicLesson from "@/components/civic/lesson";

export default async function Page({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  return <CivicLesson courseUuid={courseUuid} activityUuid={activityUuid} />;
}
