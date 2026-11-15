import CoursePage from "@/components/clinic/course-page";

export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <CoursePage courseUuid={courseUuid} />;
}
