import type { Metadata } from "next";
import BackToDemos from "@/components/back-to-demos";
import Article from "@/components/quizlet/article";

export const metadata: Metadata = {
  title: "Quiz embed: The Long Margin",
  description: "A single quiz dropped into an article, with its own score and retry.",
};

export default function QuizletPage() {
  return (
    <>
      <Article />
      <BackToDemos className="qz-demo-back" />
    </>
  );
}
