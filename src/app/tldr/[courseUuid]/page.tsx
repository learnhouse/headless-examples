import type { Metadata } from "next";
import TldrCourse from "@/components/tldr/course-page";

export const metadata: Metadata = { title: "TL;DR: course summary" };

export default async function TldrCoursePage({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <TldrCourse courseUuid={courseUuid} />;
}
