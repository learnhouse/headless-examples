import type { Metadata } from "next";
import PathsHome from "@/components/paths/home";

export const metadata: Metadata = {
  title: "Paths: learning paths",
  description: "Stitch several courses into a learning path with total time and progress.",
};

export default function PathsPage() {
  return <PathsHome />;
}
