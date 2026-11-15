import type { Metadata } from "next";
import PathPage from "@/components/paths/path-page";

export const metadata: Metadata = { title: "Paths: path" };

export default async function LearningPathPage({ params }: { params: Promise<{ pathId: string }> }) {
  const { pathId } = await params;
  return <PathPage pathId={pathId} />;
}
