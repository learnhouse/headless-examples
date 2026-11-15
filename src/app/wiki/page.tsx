import type { Metadata } from "next";
import Wiki from "@/components/wiki/wiki";

export const metadata: Metadata = {
  title: "Wiki block: a live LearnHouse lesson in your docs",
  description: "A lesson embedded as a live block inside a company wiki page.",
};

export default function Page() {
  return <Wiki />;
}
