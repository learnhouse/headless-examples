import Certificate from "@/components/clinic/certificate";

export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <Certificate courseUuid={courseUuid} />;
}
