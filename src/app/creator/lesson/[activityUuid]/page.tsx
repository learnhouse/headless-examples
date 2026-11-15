import type { Metadata } from "next";
import PreviewLesson from "@/components/creator/preview";

export const metadata: Metadata = { title: "Free preview · Noor Valdés Studio" };

export default async function Page({ params }: { params: Promise<{ activityUuid: string }> }) {
  const { activityUuid } = await params;
  return <PreviewLesson activityUuid={activityUuid} />;
}
