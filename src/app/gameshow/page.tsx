import type { Metadata } from "next";
import { Suspense } from "react";
import QuizShow from "@/components/gameshow/show";

export const metadata: Metadata = {
  title: "Quiz show: a timed game from your course quizzes",
  description: "A timed quiz game with lives, streaks and a final score, built from course quizzes.",
};

export default function GameshowPage() {
  return (
    <Suspense fallback={null}>
      <QuizShow />
    </Suspense>
  );
}
