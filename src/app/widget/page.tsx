import type { Metadata } from "next";
import Studio from "@/components/widget/studio";

export const metadata: Metadata = {
  title: "Course card: a LearnHouse blog embed",
  description:
    "A drop-in course card for any blog post, shown on a sample article with its embed snippet.",
};

export default function Page() {
  return <Studio />;
}
