import type { Metadata } from "next";
import QuizEmbed from "@/components/quizlet/quiz-embed";

export const metadata: Metadata = { title: "Quick check" };

/** One quiz block alone, for the iframe snippet. */
export default async function QuizletEmbed({
  searchParams,
}: {
  searchParams: Promise<{ course?: string; lesson?: string; quiz?: string }>;
}) {
  const { course, lesson, quiz } = await searchParams;
  return (
    <div className="qz-embed">
      {course && lesson ? (
        <QuizEmbed courseUuid={course} activityUuid={lesson} quizIndex={Math.max(0, Number(quiz) || 0)} />
      ) : (
        <p className="qz-msg">Add ?course=…&amp;lesson=… to choose a quiz.</p>
      )}
    </div>
  );
}
