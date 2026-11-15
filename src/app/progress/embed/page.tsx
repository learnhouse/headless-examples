import type { Metadata } from "next";
import ProgressWidget, { type WidgetSize } from "@/components/progress/widget";

export const metadata: Metadata = { title: "My learning" };

const SIZES: WidgetSize[] = ["small", "medium", "large"];

/** The widget alone, for the iframe snippet. */
export default async function ProgressEmbed({
  searchParams,
}: {
  searchParams: Promise<{ size?: string }>;
}) {
  const { size } = await searchParams;
  const s = SIZES.includes(size as WidgetSize) ? (size as WidgetSize) : "medium";
  return (
    <div className="pg-embed">
      <ProgressWidget size={s} standalone />
    </div>
  );
}
