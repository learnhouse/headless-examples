import { TrainingLesson } from "@/components/factory/train";

export default async function Page({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  return <TrainingLesson courseUuid={courseUuid} activityUuid={activityUuid} />;
}
