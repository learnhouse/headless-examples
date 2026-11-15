import type { Metadata } from "next";
import { Suspense } from "react";
import Typist from "@/components/typing/typist";

export const metadata: Metadata = {
  title: "Typist: learn a course by typing it",
  description: "Learn the material by typing it: lesson sentences become typing drills.",
};

export default function TypingPage() {
  return (
    <Suspense fallback={null}>
      <Typist />
    </Suspense>
  );
}
