import type { Metadata } from "next";
import CohortSetup from "@/components/cohort/setup";

export const metadata: Metadata = {
  title: "Cohort: weekly schedule",
  description: "A cohort schedule that unlocks one chapter a week from a start date you pick.",
};

export default function CohortPage() {
  return <CohortSetup />;
}
