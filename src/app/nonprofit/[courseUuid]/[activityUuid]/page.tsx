import VolunteerLesson from "@/components/nonprofit/lesson";

export default async function Page({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  return <VolunteerLesson courseUuid={courseUuid} activityUuid={activityUuid} />;
}
