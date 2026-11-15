import type { Metadata } from "next";
import { Suspense } from "react";
import FocusRoom from "@/components/focus/room";

export const metadata: Metadata = {
  title: "Focus room: a study timer with one lesson in view",
  description: "A focus timer with one lesson in view and short breaks between sessions.",
};

export default function FocusPage() {
  return (
    <Suspense fallback={null}>
      <FocusRoom />
    </Suspense>
  );
}
