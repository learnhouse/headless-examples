import type { Metadata } from "next";
import CohortSchedule from "@/components/cohort/schedule";

export const metadata: Metadata = { title: "Cohort: schedule" };

export default async function CohortSchedulePage({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <CohortSchedule courseUuid={courseUuid} />;
}
