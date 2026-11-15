import type { Metadata } from "next";
import PathLesson from "@/components/paths/lesson-page";

export const metadata: Metadata = { title: "Paths: lesson" };

export default async function PathLessonPage({
  params,
}: {
  params: Promise<{ pathId: string; activityUuid: string }>;
}) {
  const { pathId, activityUuid } = await params;
  return <PathLesson pathId={pathId} activityUuid={activityUuid} />;
}
