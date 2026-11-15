import LessonView from "@/components/bootcamp/lesson";

export default async function Page({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  return <LessonView courseUuid={courseUuid} activityUuid={activityUuid} />;
}
