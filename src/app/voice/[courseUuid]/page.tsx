import type { Metadata } from "next";
import VoicePlayer from "@/components/voice/player";

export const metadata: Metadata = { title: "Voice tutor: listening" };

export default async function VoiceCoursePage({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <VoicePlayer courseUuid={courseUuid} />;
}
