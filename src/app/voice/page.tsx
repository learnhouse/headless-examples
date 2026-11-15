import type { Metadata } from "next";
import VoiceIndex from "@/components/voice/course-index";

export const metadata: Metadata = {
  title: "Voice tutor",
  description: "Lessons read aloud, driven by voice commands like “next” and “repeat”.",
};

export default function VoicePage() {
  return <VoiceIndex />;
}
