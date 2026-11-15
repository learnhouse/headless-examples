import type { Metadata } from "next";
import CoursePage from "@/components/catalog/course-page";

export const metadata: Metadata = { title: "Shelf: course" };

export default async function CatalogCoursePage({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <CoursePage courseUuid={courseUuid} />;
}
