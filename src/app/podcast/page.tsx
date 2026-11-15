import type { Metadata } from "next";
import Shows from "@/components/podcast/shows";

export const metadata: Metadata = {
  title: "Course radio",
  description: "Any course turned into a two-voice audio show with chapters and a waveform.",
};

export default function PodcastPage() {
  return <Shows />;
}
