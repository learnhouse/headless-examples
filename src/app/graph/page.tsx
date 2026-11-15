import type { Metadata } from "next";
import GraphApp from "@/components/graph/graph-app";

export const metadata: Metadata = {
  title: "Concept map",
  description: "Courses, chapters, lessons and recurring terms drawn as an explorable graph.",
};

export default function GraphPage() {
  return <GraphApp />;
}
