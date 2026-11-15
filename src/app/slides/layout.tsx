import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Stage",
  description: "Any LearnHouse course, presented as a slide deck for live training.",
};

export default function SlidesLayout({ children }: { children: ReactNode }) {
  return children;
}
