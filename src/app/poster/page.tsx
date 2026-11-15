import type { Metadata } from "next";
import BackToDemos from "@/components/back-to-demos";
import PosterStudio from "@/components/poster/poster";

export const metadata: Metadata = {
  title: "Poster: course QR posters",
  description: "Printable posters with QR codes that open each lesson on a phone.",
};

export default function PosterPage() {
  return (
    <>
      <PosterStudio />
      <BackToDemos className="ps-demo-back" />
    </>
  );
}
