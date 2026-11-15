import type { Metadata } from "next";
import AskApp from "@/components/ask/ask-app";

export const metadata: Metadata = {
  title: "Ask the course",
  description: "Ask a question and get answers quoted from the lessons, with links to each source.",
};

export default function AskPage() {
  return <AskApp />;
}
