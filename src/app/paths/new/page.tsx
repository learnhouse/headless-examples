import type { Metadata } from "next";
import PathBuilder from "@/components/paths/builder";

export const metadata: Metadata = { title: "Paths: build a path" };

export default function NewPathPage() {
  return <PathBuilder />;
}
