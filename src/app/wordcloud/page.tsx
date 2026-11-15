import type { Metadata } from "next";
import { Suspense } from "react";
import WordMap from "@/components/wordcloud/wordmap";

export const metadata: Metadata = {
  title: "Word map: a course's vocabulary at a glance",
  description: "The vocabulary of a course as a weighted word map, linked back to lessons.",
};

export default function WordcloudPage() {
  return (
    <Suspense fallback={null}>
      <WordMap />
    </Suspense>
  );
}
