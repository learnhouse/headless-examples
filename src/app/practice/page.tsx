import type { Metadata } from "next";
import Library from "@/components/practice/library";

export const metadata: Metadata = {
  title: "Drill: practice decks",
  description: "Every quiz, flashcard and key section from your courses, as spaced-repetition decks.",
};

export default function PracticePage() {
  return <Library />;
}
