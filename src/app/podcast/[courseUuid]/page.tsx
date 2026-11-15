import type { Metadata } from "next";
import RadioPlayer from "@/components/podcast/player";

export const metadata: Metadata = { title: "Course radio: on air" };

export default async function PodcastShowPage({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <RadioPlayer courseUuid={courseUuid} />;
}
