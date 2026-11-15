import type { Metadata } from "next";
import DeckOverview from "@/components/practice/deck";

export const metadata: Metadata = { title: "Drill: deck" };

export default async function DeckPage({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <DeckOverview courseUuid={courseUuid} />;
}
