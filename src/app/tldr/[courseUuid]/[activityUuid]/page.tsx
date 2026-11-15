import type { Metadata } from "next";
import TldrLesson from "@/components/tldr/lesson-page";

export const metadata: Metadata = { title: "TL;DR: lesson" };

export default async function TldrLessonPage({
  params,
}: {
  params: Promise<{ courseUuid: string; activityUuid: string }>;
}) {
  const { courseUuid, activityUuid } = await params;
  return <TldrLesson courseUuid={courseUuid} activityUuid={activityUuid} />;
}
