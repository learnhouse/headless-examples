import type { Metadata } from "next";
import Huddle from "@/components/chatbot/huddle";

export const metadata: Metadata = {
  title: "Huddle bot: LearnHouse in team chat",
  description: "A team-chat bot that posts the lesson of the day and runs quizzes in the thread.",
};

export default function Page() {
  return <Huddle />;
}
