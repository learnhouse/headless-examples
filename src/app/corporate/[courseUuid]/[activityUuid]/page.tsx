import LessonPage from "@/components/corporate/lesson-page";

export default async function Page({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  return <LessonPage courseUuid={courseUuid} activityUuid={activityUuid} />;
}
