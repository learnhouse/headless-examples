import type { Metadata } from "next";
import EmbedView from "@/components/widget/embed-view";
import type { CardOptions } from "@/components/widget/course-card";

export const metadata: Metadata = {
  title: "Course card embed",
  description: "A LearnHouse course card, ready to sit inside an iframe on any page.",
};

type Search = Record<string, string | string[] | undefined>;

function pick<T extends string>(v: Search[string], allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ courseUuid: string }>;
  searchParams: Promise<Search>;
}) {
  const { courseUuid } = await params;
  const q = await searchParams;
  const options: CardOptions = {
    theme: pick(q.theme, ["light", "dark"], "light"),
    layout: pick(q.layout, ["full", "compact"], "full"),
    link: pick(q.link, ["reader", "docs"], "reader"),
  };
  return <EmbedView courseUuid={courseUuid} options={options} />;
}
