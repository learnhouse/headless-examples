import ModulePage from "@/components/campus/module-page";

export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <ModulePage courseUuid={courseUuid} />;
}
