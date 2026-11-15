import type { Metadata } from "next";
import BackToDemos from "@/components/back-to-demos";
import Planner from "@/components/planner/planner";

export const metadata: Metadata = {
  title: "Study planner",
  description: "Plan study sessions across a course and download them as a calendar file.",
};

export default function PlannerPage() {
  return (
    <>
      <Planner />
      <BackToDemos className="pl-demo-back" />
    </>
  );
}
