import type { Metadata } from "next";
import Dashboard from "@/components/bootcamp/dashboard";

export const metadata: Metadata = {
  title: "Forge",
  description: "A code-first bootcamp dashboard with sprints, challenges and a cohort leaderboard, built on the LearnHouse API.",
};

export default function Page() {
  return <Dashboard />;
}
