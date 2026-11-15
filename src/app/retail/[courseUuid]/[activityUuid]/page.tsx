import ShiftLesson from "@/components/retail/lesson";

export default async function Page({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  // Keyed so the lesson clock restarts on every lesson.
  return <ShiftLesson key={activityUuid} courseUuid={courseUuid} activityUuid={activityUuid} />;
}
