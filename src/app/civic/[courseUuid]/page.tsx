import CivicCourse from "@/components/civic/course";

export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <CivicCourse courseUuid={courseUuid} />;
}
