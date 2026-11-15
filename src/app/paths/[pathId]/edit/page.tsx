import type { Metadata } from "next";
import PathBuilder from "@/components/paths/builder";

export const metadata: Metadata = { title: "Paths: edit path" };

export default async function EditPathPage({ params }: { params: Promise<{ pathId: string }> }) {
  const { pathId } = await params;
  return <PathBuilder pathId={pathId} />;
}
