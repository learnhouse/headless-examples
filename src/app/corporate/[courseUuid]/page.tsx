import CoursePage from "@/components/corporate/course-page";

export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <CoursePage courseUuid={courseUuid} />;
}
