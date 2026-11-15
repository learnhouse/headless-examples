import { TrainingModule } from "@/components/factory/train";

export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <TrainingModule courseUuid={courseUuid} />;
}
