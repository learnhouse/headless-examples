import type { Metadata } from "next";
import VolunteerBadge from "@/components/nonprofit/badge";

export const metadata: Metadata = { title: "Your badge · Volunteer Hub" };

export default function Page() {
  return <VolunteerBadge />;
}
