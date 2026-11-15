import type { Metadata } from "next";
import QuickQuiz from "@/components/retail/quiz";

export const metadata: Metadata = { title: "Quick quiz · Shift" };

export default async function Page({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <QuickQuiz courseUuid={courseUuid} />;
}
