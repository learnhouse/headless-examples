import type { Metadata } from "next";
import { Suspense } from "react";
import FillTheGap from "@/components/cloze/fill";

export const metadata: Metadata = {
  title: "Fill the gap: cloze practice from your lessons",
  description: "Fill-in-the-blank exercises generated from key terms in each lesson.",
};

export default function ClozePage() {
  return (
    <Suspense fallback={null}>
      <FillTheGap />
    </Suspense>
  );
}
