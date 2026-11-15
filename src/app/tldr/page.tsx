import type { Metadata } from "next";
import TldrHome from "@/components/tldr/home";

export const metadata: Metadata = {
  title: "TL;DR",
  description: "Short summaries and key terms pulled from each lesson’s own sentences.",
};

export default function TldrPage() {
  return <TldrHome />;
}
